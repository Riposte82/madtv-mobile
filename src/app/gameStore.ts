import { CELLS_PER_DAY, CELL_MINUTES } from '../engine/config';
import { advance, applyCommand, createGame } from '../engine/sim';
import type { Command, CommandError, CommandResult, GameState, Station } from '../engine/types';
import { AUTO_SAVE_KEY, SaveSlots } from '../persist/saveSlots';
import type { SaveSlotInfo } from '../persist/saveSlots';

// Speed 0 pauses. At 1x one real second advances one game minute. A full day
// takes 24 minutes. The schedule engine still resolves half-hour cells; the
// UI-side wall-clock accumulator advances and persists the minute between cells.
export type Speed = 0 | 1 | 2 | 4 | 8;

export const MS_PER_MINUTE_AT_1X = 1000;
const MAX_FRAME_DELTA_MS = 250;

export interface Notice {
  id: number;
  reason: CommandError;
}

export function randomSeedText(): string {
  return `ui-${Date.now().toString(36)}-${Math.floor(Math.random() * 0x7fffffff).toString(36)}`;
}

export function playerStation(state: GameState): Station {
  const station = state.stations[0];
  if (!station) throw new Error('game state has no player station');
  return station;
}

export class GameStore {
  state: GameState;
  speed: Speed = 1;
  version = 0;
  notice: Notice | null = null;

  private listeners = new Set<() => void>();
  private accumulator = 0;
  private pausedByVisibility = false;
  private noticeSeq = 0;
  private slots: SaveSlots | null;
  private menuOpen = false;
  private protectAutosave = false;
  storageError = false;
  session = 0;

  constructor(seedText: string, slots?: SaveSlots) {
    this.state = createGame(seedText);
    this.slots = slots ?? null;
  }

  newGame(seedText: string, classic = false): void {
    this.state = createGame(seedText, classic);
    this.accumulator = 0;
    this.speed = 1;
    this.notice = null;
    this.session++;
    this.protectAutosave = false;
    this.autosave();
    this.notify();
  }

  // Finish recovery before starting the timer or allowing user commands.
  async restore(): Promise<void> {
    if (!this.slots) return;
    try {
      if (await this.slots.hasAutosave()) {
        this.state = await this.slots.load(AUTO_SAVE_KEY);
        this.speed = 0;
      }
    } catch {
      // Preserve an unreadable or newer save until explicit new game/load.
      this.speed = 0;
      this.storageError = true;
      this.protectAutosave = true;
    }
    this.notify();
  }

  autosave(): void {
    if (!this.slots || this.protectAutosave) return;
    void this.slots.save(AUTO_SAVE_KEY, this.state).then(
      () => this.setStorageError(false),
      () => this.setStorageError(true),
    );
  }

  private setStorageError(error: boolean): void {
    if (error === this.storageError) return;
    this.storageError = error;
    this.notify();
  }

  setMenuOpen(open: boolean): void {
    this.menuOpen = open;
  }

  finishDay(): void {
    if (!playerStation(this.state).alive || this.menuOpen) return;
    this.speed = 0;
    this.accumulator = 0;
    advance(this.state, CELLS_PER_DAY - this.state.cell);
    this.autosave();
    this.notify();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  isRunning(): boolean {
    return this.speed > 0 && !this.pausedByVisibility && !this.menuOpen && playerStation(this.state).alive;
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    if (speed === 0) this.autosave();
    this.notify();
  }

  setPausedByVisibility(hidden: boolean): void {
    if (hidden && !this.pausedByVisibility) this.autosave();
    this.pausedByVisibility = hidden;
    this.accumulator = 0;
    this.notify();
  }

  // Accumulator pattern: simulation ticks are decoupled from render frames.
  tick(deltaMs: number): void {
    if (!this.isRunning()) return;
    this.accumulator += Math.min(deltaMs, MAX_FRAME_DELTA_MS) * this.speed;
    const steps = Math.floor(this.accumulator / MS_PER_MINUTE_AT_1X);
    if (steps <= 0) return;
    const previousDay = this.state.day;
    const remaining = (CELLS_PER_DAY - this.state.cell) * CELL_MINUTES - this.state.minuteInCell;
    const minutes = Math.min(steps, remaining);
    this.accumulator -= minutes * MS_PER_MINUTE_AT_1X;
    const elapsed = this.state.minuteInCell + minutes;
    advance(this.state, Math.floor(elapsed / CELL_MINUTES));
    this.state.minuteInCell = elapsed % CELL_MINUTES;
    if (this.state.day !== previousDay) {
      if (!playerStation(this.state).alive) this.speed = 0;
      this.autosave();
    }
    this.notify();
  }

  async listSlots(): Promise<SaveSlotInfo[]> {
    return this.slots ? this.slots.list() : [];
  }

  async saveGame(key: string): Promise<void> {
    if (this.slots) await this.slots.save(key, this.state);
  }

  // Returns false when no store is attached or the slot is missing/corrupt.
  async loadGame(key: string): Promise<boolean> {
    if (!this.slots) return false;
    try {
      this.state = await this.slots.load(key);
    } catch {
      return false;
    }
    this.accumulator = 0;
    this.speed = 0;
    this.notice = null;
    this.session++;
    this.protectAutosave = false;
    this.autosave();
    this.notify();
    return true;
  }

  async deleteSlot(key: string): Promise<void> {
    if (this.slots) await this.slots.remove(key);
  }

  dispatch(command: Command): CommandResult {
    const result = applyCommand(this.state, command);
    if (!result.ok) {
      this.noticeSeq += 1;
      this.notice = { id: this.noticeSeq, reason: result.reason };
    } else {
      this.autosave();
    }
    this.notify();
    return result;
  }

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}
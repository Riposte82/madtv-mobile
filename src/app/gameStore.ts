import { advance, applyCommand, createGame } from '../engine/sim';
import type { Command, CommandError, CommandResult, GameState, Station } from '../engine/types';
import { AUTO_SAVE_KEY, SaveSlots } from '../persist/saveSlots';
import type { SaveSlotInfo } from '../persist/saveSlots';

// Speed 0 pauses. 1x plays one 30-minute cell per real second, so a game day
// takes 48 s. The engine stays deterministic; only this UI-side accumulator is
// wall-clock driven.
export type Speed = 0 | 1 | 2 | 4;

export const MS_PER_CELL_AT_1X = 1000;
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
  private lastDay: number;

  constructor(seedText: string, slots?: SaveSlots) {
    this.state = createGame(seedText);
    this.slots = slots ?? null;
    this.lastDay = this.state.day;
  }

  newGame(seedText: string, classic = false): void {
    this.state = createGame(seedText, classic);
    this.accumulator = 0;
    this.speed = 1;
    this.notice = null;
    this.lastDay = this.state.day;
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
    return this.speed > 0 && !this.pausedByVisibility;
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    this.notify();
  }

  setPausedByVisibility(hidden: boolean): void {
    this.pausedByVisibility = hidden;
    this.accumulator = 0;
    this.notify();
  }

  // Accumulator pattern: simulation ticks are decoupled from render frames.
  tick(deltaMs: number): void {
    if (!this.isRunning()) return;
    this.accumulator += Math.min(deltaMs, MAX_FRAME_DELTA_MS) * this.speed;
    const steps = Math.floor(this.accumulator / MS_PER_CELL_AT_1X);
    if (steps <= 0) return;
    this.accumulator -= steps * MS_PER_CELL_AT_1X;
    advance(this.state, steps);
    if (this.state.day !== this.lastDay) {
      this.lastDay = this.state.day;
      if (this.slots) void this.slots.save(AUTO_SAVE_KEY, this.state);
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
    this.speed = 1;
    this.notice = null;
    this.lastDay = this.state.day;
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
    }
    this.notify();
    return result;
  }

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}
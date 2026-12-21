import { CELLS_PER_DAY, CELL_MINUTES, SAVE_VERSION } from './config';
import { yearForDay } from './clock';
import { eraForYear } from './history';
import { topicForKey } from './news';
import type { GameState, SaveDocument } from './types';
import { WORLD_EVENT_MIN_GAP_DAYS } from './worldEvents';

const MAP_MARKER = '__mapEntries';

// Map values survive JSON only via an explicit envelope; the reviver turns
// them back into Maps so catalogueByTitleId keeps its identity semantics.
function replacer(_key: string, value: unknown): unknown {
  if (value instanceof Map) {
    return { [MAP_MARKER]: Array.from(value.entries()) };
  }
  return value;
}

function reviver(_key: string, value: unknown): unknown {
  if (value !== null && typeof value === 'object' && MAP_MARKER in (value as Record<string, unknown>)) {
    const entries = (value as Record<string, unknown>)[MAP_MARKER] as [number, number][];
    return new Map<number, number>(entries);
  }
  return value;
}

export function serializeState(state: GameState): Record<string, unknown> {
  return JSON.parse(JSON.stringify(state, replacer)) as Record<string, unknown>;
}

export function encodeSave(state: GameState, createdAt?: string): SaveDocument {
  return {
    version: SAVE_VERSION,
    createdAt,
    seed: state.seed,
    state: serializeState(state),
  };
}

export class SaveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveFormatError';
  }
}

export function decodeSave(doc: SaveDocument): GameState {
  if (!doc || typeof doc !== 'object') throw new SaveFormatError('Save document is not an object');
  if (doc.version !== SAVE_VERSION) {
    throw new SaveFormatError(`Unsupported save version ${doc.version}; expected ${SAVE_VERSION}`);
  }
  if (typeof doc.seed !== 'number') throw new SaveFormatError('Save document has no numeric seed');
  const state = JSON.parse(JSON.stringify(doc.state), reviver) as GameState;
  if (!state || !Number.isInteger(state.day) || state.day < 1 ||
      !Number.isInteger(state.cell) || state.cell < 0 || state.cell >= CELLS_PER_DAY ||
      !Array.isArray(state.stations) || !state.stations[0]?.isPlayer ||
      !Array.isArray(state.catalogue) || !state.catalogue.length ||
      !Number.isFinite(state.rng?.state) || !state.genrePopularity ||
      ![state.offers, state.contracts, state.reports, state.ledger, state.loans,
        state.events, state.commandLog].every(Array.isArray) ||
      state.stations.some((station, id) => station?.id !== id || !Number.isFinite(station.cash) ||
        !Array.isArray(station.schedule) || station.schedule.length !== station.channels ||
        station.schedule.some((row) => !Array.isArray(row) || row.length !== CELLS_PER_DAY ||
          row.some((value) => value !== -1 && !state.catalogue[value])))) {
    throw new SaveFormatError('Save state is incomplete');
  }
  // Older version-1 saves recorded only the half-hour cell. Resume at its start.
  if (state.minuteInCell === undefined) state.minuteInCell = 0;
  if (!Number.isInteger(state.minuteInCell) || state.minuteInCell < 0 || state.minuteInCell >= CELL_MINUTES) {
    throw new SaveFormatError('Save has an invalid minute within the schedule cell');
  }
  if (!(state.catalogueByTitleId instanceof Map)) {
    throw new SaveFormatError('Save state lost its title index');
  }
  if (typeof state.nextLoanId !== 'number') {
    state.nextLoanId = state.loans.reduce((max, loan) => Math.max(max, loan.id), 0) + 1;
  }
  // Saves from before the transmitter-upgrade and satellite features lack
  // towerLevel and satellite.
  for (const station of state.stations) {
    if (typeof station.towerLevel !== 'number') station.towerLevel = 1;
    if (typeof station.satellite !== 'boolean') station.satellite = false;
  }
  // Saves from before the world-events feature lack the event state.
  if (!Array.isArray(state.activeEvents)) state.activeEvents = [];
  if (typeof state.nextWorldEventDay !== 'number') {
    state.nextWorldEventDay = state.day + WORLD_EVENT_MIN_GAP_DAYS;
  }
  // Saves from before the production feature lack the production state.
  if (!Array.isArray(state.productions)) state.productions = [];
  if (typeof state.nextProductionId !== 'number') {
    state.nextProductionId = state.productions.reduce((max, entry) => Math.max(max, entry.id), 0) + 1;
  }
  // Saves from before the sequel feature lack parentId; treat legacy
  // productions as non-sequels.
  for (const entry of state.productions) {
    if (entry.parentId === undefined) entry.parentId = null;
  }
  // Saves from before the historical-progression feature lack the era state;
  // derive it from the saved day so legacy saves resume in the right era.
  if (typeof state.lastHistoryYear !== 'number') {
    state.lastHistoryYear = yearForDay(state.day);
  }
  if (typeof state.currentEraId !== 'string') {
    state.currentEraId = eraForYear(yearForDay(state.day)).id;
  }
  // Saves from before the classic-mode feature lack the flag; treat them as
  // regular era-progression games.
  if (typeof state.classic !== 'boolean') state.classic = false;
  // Saves from before the news-topic feature lack item.topic; derive it so the
  // UI never has to handle missing topics for migrated saves.
  if (!Array.isArray(state.news)) state.news = [];
  for (const item of state.news) {
    if (item.topic === undefined) item.topic = topicForKey(item.key);
  }
  if (state.seed !== doc.seed) throw new SaveFormatError('Save seed does not match state');
  return state;
}

// Stable canonical JSON (sorted keys) so two states can be compared for
// determinism without depending on property insertion order.
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortDeep(value), replacer);
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value instanceof Map) return value;
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      out[key] = sortDeep(source[key]);
    }
    return out;
  }
  return value;
}

export function snapshot(state: GameState): string {
  return stableStringify(state);
}
// Balance-harness helpers: a scripted "reasonable player" policy plus an idle
// policy, and metric collection for GAMEPLAY_MECHANICS.md §10 targets.
// Not a vitest suite (filename is not *.test.ts); consumed by balance.test.ts.
import { advance, applyCommand, createGame } from '../../src/engine/sim';
import { forecast, freshnessFor } from '../../src/engine/audience';
import { loanCapacity } from '../../src/engine/finance';
import { blocksInSchedule, clearSchedule, liveCellsPerDay } from '../../src/engine/schedule';
import { CELLS_PER_DAY, LOAN_MIN } from '../../src/engine/config';
import type { BusEvent, Contract, GameState, Genre, Programme, Station } from '../../src/engine/types';

export const RUN_DAYS = 400;
export const YEAR_ONE_DAY = 365;
export const EQUILIBRIUM_WINDOW = 90;
export const SEEDS = ['alpha', 'bravo', 'charlie', 'delta', 'echo'] as const;
export const IDLE_SEEDS = ['idle-alpha', 'idle-bravo'] as const;

// Zones from config DAYPARTS: morning 14-21, daytime 22-31, primetime 32-41.
// Late night (42-47) is skipped: low audience factor, pure cost.
const PRIMETIME_CELLS = cellRange(32, 42);
const DAYTIME_CELLS = cellRange(22, 32);

const POOL_SIZE = 20;
const POOL_GENRE_CAP = 2;
const FATIGUE_CEILING = 24;
const SIGN_MARGIN = 1.35;
const MAX_ACTIVE_CONTRACTS = 2;
const LOAN_CASH_TRIGGER = 80_000;
const LOAN_TARGET = 150_000;
const REBUILD_INTERVAL_DAYS = 7;

function cellRange(from: number, toExclusive: number): number[] {
  const cells: number[] = [];
  for (let cell = from; cell < toExclusive; cell += 1) cells.push(cell);
  return cells;
}

function playerOf(state: GameState): GameState['stations'][number] {
  const player = state.stations.find((station) => station.isPlayer);
  if (!player) throw new Error('player station missing');
  return player;
}

function scoreOf(programme: Programme): number {
  return (programme.quality + programme.popularity) * freshnessFor(programme.fatigue);
}

// Free-licence titles only: no acquisition cost, no per-broadcast fee, never
// expire. Genre-capped and fatigue-aware so the schedule rotates and no genre
// is overexposed.
function candidatePool(state: GameState): Programme[] {
  const candidates = state.catalogue.filter(
    (programme) => programme.licenceType === 'free' && programme.fatigue <= FATIGUE_CEILING,
  );
  candidates.sort((a, b) => scoreOf(b) - scoreOf(a) || a.id - b.id);
  const perGenre = new Map<Genre, number>();
  const pool: Programme[] = [];
  for (const programme of candidates) {
    const seen = perGenre.get(programme.genre) ?? 0;
    if (seen >= POOL_GENRE_CAP) continue;
    perGenre.set(programme.genre, seen + 1);
    pool.push(programme);
    if (pool.length >= POOL_SIZE) break;
  }
  return pool;
}

function nextPick(pool: readonly Programme[], used: Set<number>): Programme | null {
  for (const programme of pool) {
    if (!used.has(programme.id)) return programme;
  }
  let best: Programme | null = null;
  for (const programme of pool) {
    if (best === null || programme.fatigue < best.fatigue) best = programme;
  }
  return best;
}

// Clears the schedule and refills primetime then daytime, one airing per title
// per day (avoids repetition penalties), across all owned channels.
export function rebuildSchedule(state: GameState): void {
  const player = playerOf(state);
  clearSchedule(player.schedule);
  const pool = candidatePool(state);
  if (pool.length === 0) return;
  const used = new Set<number>();
  for (const zone of [PRIMETIME_CELLS, DAYTIME_CELLS]) {
    for (const cell of zone) {
      const programme = nextPick(pool, used);
      if (programme === null) return;
      for (let channel = 0; channel < player.channels; channel += 1) {
        const result = applyCommand(state, {
          type: 'placeProgramme',
          programmeId: programme.id,
          channel,
          cell,
        });
        if (result.ok) {
          used.add(programme.id);
          break;
        }
      }
    }
  }
}

// Best expected segment-viewer sum across all scheduled blocks for the offer's
// segments, using the engine's own (pure) forecast.
function bestExpectedSegmentViewers(state: GameState, offer: Contract): number {
  const player = playerOf(state);
  let best = 0;
  for (const block of blocksInSchedule(player.schedule)) {
    const view = forecast(state, player.id, block.programmeId, block.channel, block.startCell);
    let sum = 0;
    for (const segment of view.segments) {
      if (offer.segments.includes(segment.segment)) sum += segment.viewers;
    }
    if (sum > best) best = sum;
  }
  return best;
}

function signEligibleOffers(state: GameState): void {
  const player = playerOf(state);
  let active = state.contracts.filter((contract) => contract.stationId === player.id).length;
  if (active >= MAX_ACTIVE_CONTRACTS) return;
  for (const offer of [...state.offers]) {
    if (active >= MAX_ACTIVE_CONTRACTS) break;
    const expected = bestExpectedSegmentViewers(state, offer);
    if (expected < offer.minSegmentViewers * SIGN_MARGIN) continue;
    const result = applyCommand(state, { type: 'signContract', offerId: offer.id });
    if (result.ok) active += 1;
  }
}

function manageFinances(state: GameState): void {
  const player = playerOf(state);
  if (player.cash >= LOAN_CASH_TRIGGER) return;
  const capacity = loanCapacity(state, player);
  const wanted = Math.min(capacity, LOAN_TARGET);
  if (wanted < LOAN_MIN) return;
  applyCommand(state, { type: 'takeLoan', amount: wanted });
}

export interface DayMetrics {
  genreViewers: Map<Genre, number>;
  fulfilled: number;
  failed: number;
}

export interface RivalRunSummary {
  stationId: number;
  name: string;
  style: string;
  bankrupt: boolean;
  bankruptcyDay: number | null;
  firstNegativeDay: number | null;
  finalCash: number;
  minCash: number;
  liveCellsAtEnd: number;
  contractsFulfilled: number;
  contractsFailed: number;
  // Days on which the rival carried an outstanding loan balance.
  loanDays: number;
  // Weekly samples of the rival cash, so artifacts stay small.
  cashCurve: Array<{ day: number; cash: number }>;
}

interface RivalTracker {
  rivals: Station[];
  minCash: Map<number, number>;
  firstNegativeDay: Map<number, number | null>;
  bankruptcyDay: Map<number, number | null>;
  fulfilled: Map<number, number>;
  failed: Map<number, number>;
  loanDays: Map<number, number>;
  cashCurve: Map<number, Array<{ day: number; cash: number }>>;
}

function createRivalTracker(state: GameState): RivalTracker {
  const rivals = state.stations.filter((station) => !station.isPlayer);
  const tracker: RivalTracker = {
    rivals,
    minCash: new Map(),
    firstNegativeDay: new Map(),
    bankruptcyDay: new Map(),
    fulfilled: new Map(),
    failed: new Map(),
    loanDays: new Map(),
    cashCurve: new Map(),
  };
  for (const rival of rivals) {
    tracker.minCash.set(rival.id, rival.cash);
    tracker.firstNegativeDay.set(rival.id, null);
    tracker.bankruptcyDay.set(rival.id, null);
    tracker.fulfilled.set(rival.id, 0);
    tracker.failed.set(rival.id, 0);
    tracker.loanDays.set(rival.id, 0);
    tracker.cashCurve.set(rival.id, []);
  }
  return tracker;
}

function sampleRivals(tracker: RivalTracker, state: GameState, weekly: boolean): void {
  for (const rival of tracker.rivals) {
    if (rival.cash < 0) {
      const first = tracker.firstNegativeDay.get(rival.id);
      if (first === null || first === undefined) tracker.firstNegativeDay.set(rival.id, state.day);
    }
    if (!rival.alive) {
      const known = tracker.bankruptcyDay.get(rival.id);
      if (known === null || known === undefined) tracker.bankruptcyDay.set(rival.id, state.day);
    }
    tracker.minCash.set(rival.id, Math.min(tracker.minCash.get(rival.id) ?? rival.cash, rival.cash));
    const loanBalance = state.loans.reduce(
      (sum, loan) => (loan.stationId === rival.id ? sum + loan.remaining : sum),
      0,
    );
    if (loanBalance > 0) {
      tracker.loanDays.set(rival.id, (tracker.loanDays.get(rival.id) ?? 0) + 1);
    }
    if (weekly) {
      tracker.cashCurve.get(rival.id)?.push({ day: state.day, cash: rival.cash });
    }
  }
}

function absorbRivalContractEvents(tracker: RivalTracker, events: readonly BusEvent[]): void {
  for (const busEvent of events) {
    const event = busEvent.event;
    if (event.type !== 'contractFulfilled' && event.type !== 'contractFailed') continue;
    if (event.stationId === 0) continue;
    if (event.type === 'contractFulfilled') {
      tracker.fulfilled.set(event.stationId, (tracker.fulfilled.get(event.stationId) ?? 0) + 1);
    } else {
      tracker.failed.set(event.stationId, (tracker.failed.get(event.stationId) ?? 0) + 1);
    }
  }
}

function summarizeRivals(tracker: RivalTracker, state: GameState): RivalRunSummary[] {
  return tracker.rivals.map((rival) => ({
    stationId: rival.id,
    name: rival.name,
    style: rival.style ?? 'unknown',
    bankrupt: !rival.alive,
    bankruptcyDay: tracker.bankruptcyDay.get(rival.id) ?? null,
    firstNegativeDay: tracker.firstNegativeDay.get(rival.id) ?? null,
    finalCash: rival.cash,
    minCash: tracker.minCash.get(rival.id) ?? rival.cash,
    liveCellsAtEnd: liveCellsPerDay(rival.schedule),
    contractsFulfilled: tracker.fulfilled.get(rival.id) ?? 0,
    contractsFailed: tracker.failed.get(rival.id) ?? 0,
    loanDays: tracker.loanDays.get(rival.id) ?? 0,
    cashCurve: tracker.cashCurve.get(rival.id) ?? [],
  }));
}

// state.events is front-trimmed at EVENT_CAP, so per-day capture walks from the
// previous day's dayResolved marker (a stable object reference) to today's.
// dayResolved is emitted last each day, so the window is exactly one day.
function collectDayEvents(
  state: GameState,
  previousMarker: BusEvent | null,
): { events: BusEvent[]; marker: BusEvent | null; truncated: boolean } {
  let markerIndex = -1;
  for (let i = state.events.length - 1; i >= 0; i -= 1) {
    if (state.events[i]?.event.type === 'dayResolved') {
      markerIndex = i;
      break;
    }
  }
  if (markerIndex < 0) return { events: [], marker: previousMarker, truncated: true };
  const previousIndex = previousMarker ? state.events.indexOf(previousMarker) : -1;
  const events = state.events.slice(previousIndex + 1, markerIndex + 1);
  return {
    events,
    marker: state.events[markerIndex]!,
    truncated: previousMarker !== null && previousIndex < 0,
  };
}

function absorbDayEvents(state: GameState, events: readonly BusEvent[], metrics: DayMetrics): void {
  for (const busEvent of events) {
    const event = busEvent.event;
    switch (event.type) {
      case 'broadcastCompleted': {
        if (event.stationId !== 0) break;
        const programme = state.catalogue[event.programmeId];
        if (!programme) break;
        metrics.genreViewers.set(programme.genre, (metrics.genreViewers.get(programme.genre) ?? 0) + event.viewers);
        break;
      }
      case 'contractFulfilled': {
        if (event.stationId === 0) metrics.fulfilled += 1;
        break;
      }
      case 'contractFailed': {
        if (event.stationId === 0) metrics.failed += 1;
        break;
      }
      default:
        break;
    }
  }
}

export interface RunSummary {
  seed: string;
  policy: 'competent' | 'idle';
  runDays: number;
  survivedYearOne: boolean;
  aliveAtEnd: boolean;
  bankrupt: boolean;
  bankruptcyDay: number | null;
  finalCash: number;
  minCash: number;
  // Weekly samples of the daily report cash, so artifacts stay small.
  cashCurve: Array<{ day: number; cash: number }>;
  marketShareEquilibriumAvg: number;
  contractsFulfilled: number;
  contractsFailed: number;
  fulfilmentRate: number | null;
  genreMixEquilibrium: Record<string, number>;
  maxGenreShareEquilibrium: number;
  eventTruncationDays: number;
  rivals: RivalRunSummary[];
}

interface Accumulator {
  fulfilled: number;
  failed: number;
  equilibriumGenreViewers: Map<Genre, number>;
  truncatedDays: number;
}

function genreMixRecord(viewers: Map<Genre, number>): { mix: Record<string, number>; maxShare: number } {
  let total = 0;
  for (const value of viewers.values()) total += value;
  const mix: Record<string, number> = {};
  let maxShare = 0;
  if (total > 0) {
    for (const [genre, value] of viewers) {
      const share = value / total;
      mix[genre] = share;
      if (share > maxShare) maxShare = share;
    }
  }
  return { mix, maxShare };
}

export function runCompetentGame(seedText: string, days: number): RunSummary {
  const state = createGame(seedText);
  const player = playerOf(state);
  const accumulator: Accumulator = {
    fulfilled: 0,
    failed: 0,
    equilibriumGenreViewers: new Map(),
    truncatedDays: 0,
  };
  const cashCurve: Array<{ day: number; cash: number }> = [];
  const equilibriumShares: number[] = [];
  const rivalTracker = createRivalTracker(state);
  let marker: BusEvent | null = null;
  let minCash = player.cash;
  let bankruptcyDay: number | null = null;

  rebuildSchedule(state);
  const startDay = state.day;
  for (let elapsed = 0; elapsed < days; elapsed += 1) {
    const day = state.day;
    if ((day - startDay) % REBUILD_INTERVAL_DAYS === 0) rebuildSchedule(state);
    signEligibleOffers(state);
    manageFinances(state);

    advance(state, CELLS_PER_DAY);

    const collected = collectDayEvents(state, marker);
    marker = collected.marker;
    if (collected.truncated) accumulator.truncatedDays += 1;
    const dayMetrics: DayMetrics = { genreViewers: new Map(), fulfilled: 0, failed: 0 };
    absorbDayEvents(state, collected.events, dayMetrics);
    accumulator.fulfilled += dayMetrics.fulfilled;
    accumulator.failed += dayMetrics.failed;
    absorbRivalContractEvents(rivalTracker, collected.events);
    sampleRivals(rivalTracker, state, elapsed % 7 === 0);

    const report = state.reports[state.reports.length - 1];
    if (report) {
      minCash = Math.min(minCash, report.cash);
      if (elapsed % 7 === 0) cashCurve.push({ day: report.day, cash: report.cash });
      if (report.day > startDay + days - EQUILIBRIUM_WINDOW) {
        equilibriumShares.push(report.marketShare);
        for (const [genre, viewers] of dayMetrics.genreViewers) {
          accumulator.equilibriumGenreViewers.set(genre, (accumulator.equilibriumGenreViewers.get(genre) ?? 0) + viewers);
        }
      }
    }
    if (!player.alive && bankruptcyDay === null) bankruptcyDay = day + 1;
    if (!player.alive) break;
  }

  const yearOneReport = [...state.reports].reverse().find((report) => report.day >= YEAR_ONE_DAY);
  const survivedYearOne =
    player.alive &&
    state.day >= YEAR_ONE_DAY &&
    (yearOneReport ? yearOneReport.cash > 0 : player.cash > 0);
  const decided = accumulator.fulfilled + accumulator.failed;
  const { mix, maxShare } = genreMixRecord(accumulator.equilibriumGenreViewers);

  return {
    seed: seedText,
    policy: 'competent',
    runDays: state.day - startDay + 1,
    survivedYearOne,
    aliveAtEnd: player.alive,
    bankrupt: !player.alive,
    bankruptcyDay,
    finalCash: player.cash,
    minCash,
    cashCurve,
    marketShareEquilibriumAvg:
      equilibriumShares.length > 0
        ? equilibriumShares.reduce((sum, value) => sum + value, 0) / equilibriumShares.length
        : 0,
    contractsFulfilled: accumulator.fulfilled,
    contractsFailed: accumulator.failed,
    fulfilmentRate: decided > 0 ? accumulator.fulfilled / decided : null,
    genreMixEquilibrium: mix,
    maxGenreShareEquilibrium: maxShare,
    eventTruncationDays: accumulator.truncatedDays,
    rivals: summarizeRivals(rivalTracker, state),
  };
}

export function runIdleGame(seedText: string, days: number): RunSummary {
  const state = createGame(seedText);
  const player = playerOf(state);
  const cashCurve: Array<{ day: number; cash: number }> = [];
  const rivalTracker = createRivalTracker(state);
  let marker: BusEvent | null = null;
  let minCash = player.cash;
  let bankruptcyDay: number | null = null;
  const startDay = state.day;

  for (let elapsed = 0; elapsed < days; elapsed += 1) {
    advance(state, CELLS_PER_DAY);
    const collected = collectDayEvents(state, marker);
    marker = collected.marker;
    absorbRivalContractEvents(rivalTracker, collected.events);
    sampleRivals(rivalTracker, state, elapsed % 7 === 0);
    const report = state.reports[state.reports.length - 1];
    if (report) {
      minCash = Math.min(minCash, report.cash);
      if (elapsed % 7 === 0) cashCurve.push({ day: report.day, cash: report.cash });
    }
    if (!player.alive && bankruptcyDay === null) bankruptcyDay = state.day;
    if (!player.alive) break;
  }

  return {
    seed: seedText,
    policy: 'idle',
    runDays: state.day - startDay + 1,
    survivedYearOne: false,
    aliveAtEnd: player.alive,
    bankrupt: !player.alive,
    bankruptcyDay,
    finalCash: player.cash,
    minCash,
    cashCurve,
    marketShareEquilibriumAvg: 0,
    contractsFulfilled: 0,
    contractsFailed: 0,
    fulfilmentRate: null,
    genreMixEquilibrium: {},
    maxGenreShareEquilibrium: 0,
    eventTruncationDays: 0,
    rivals: summarizeRivals(rivalTracker, state),
  };
}
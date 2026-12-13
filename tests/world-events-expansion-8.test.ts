import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  DOCUMENTARY_WAVE_DELTA,
  DOUBLE_BILL_FATIGUE,
  EXPORT_DEAL_AMOUNT,
  EXPORT_DEAL_MIN_DAY,
  FAD_FADE_DELTA,
  GOODWILL_REPUTATION,
  SCIFI_CRAZE_DELTA,
  SHOWDOWN_LOSER_POPULARITY,
  SHOWDOWN_WINNER_POPULARITY,
  SIGNAL_UPGRADE_COVERAGE,
  WORLD_EVENT_DEFS,
  type WorldEventDef,
} from '../src/engine/worldEvents';

const probeEvent: GameEvent = { type: 'worldEvent', defId: 'probe', day: 1, params: {} };

function def(id: string): WorldEventDef {
  const found = WORLD_EVENT_DEFS.find((entry) => entry.id === id);
  expect(found, `def ${id} exists`).toBeDefined();
  return found!;
}

// Marks every free-audience programme as aired and returns their ids.
function broadcastFreeProgrammes(state: GameState): number[] {
  const ids = state.catalogue
    .filter((entry) => entry.licenceType === 'free')
    .map((entry) => entry.id);
  for (const id of ids) state.catalogue[id]!.broadcastCount = 1;
  return ids;
}

function applyBuild(state: GameState, id: string) {
  const built = def(id).build(state);
  emitWithEffects(state, probeEvent, built.effects);
  return built;
}

describe('world events: batch 8 genre defs', () => {
  it('scifiCraze lifts scifi and nothing else', () => {
    const craze = def('scifiCraze');
    const state = createGame('we8-scifi');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'scifiCraze');
    expect(built.params).toEqual({ genre: 'scifi' });
    expect(state.genrePopularity.scifi).toBeCloseTo(before.scifi! + SCIFI_CRAZE_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'scifi') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
    expect(craze.durationDays).toBe(0);
  });

  it('documentaryWave lifts documentary and nothing else', () => {
    const wave = def('documentaryWave');
    const state = createGame('we8-docu');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'documentaryWave');
    expect(built.params).toEqual({ genre: 'documentary' });
    expect(state.genrePopularity.documentary).toBeCloseTo(
      before.documentary! + DOCUMENTARY_WAVE_DELTA,
      10,
    );
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'documentary') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
  });

  it('fadFade hits the most popular genre only', () => {
    const fad = def('fadFade');
    const state = createGame('we8-fad');
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      state.genrePopularity[genre] = 50;
    }
    state.genrePopularity.scifi = 80;
    state.genrePopularity.drama = 20;
    const built = applyBuild(state, 'fadFade');
    expect(built.params).toEqual({ genre: 'scifi' });
    expect(state.genrePopularity.scifi).toBe(80 - FAD_FADE_DELTA);
    expect(state.genrePopularity.drama).toBe(20);
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      if (genre !== 'scifi' && genre !== 'drama') {
        expect(state.genrePopularity[genre]).toBe(50);
      }
    }
    expect(fad.durationDays).toBe(0);
  });
});

describe('world events: batch 8 station defs', () => {
  it('exportDeal needs an alive station and pays exactly one', () => {
    const deal = def('exportDeal');
    expect(deal.minDay).toBe(EXPORT_DEAL_MIN_DAY);
    const state = createGame('we8-export');
    for (const station of state.stations) station.alive = false;
    expect(deal.condition?.(state)).toBe(false);
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(deal.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'exportDeal');
    const targetId = built.params.stationId as number;
    expect([1, 2]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(built.params.amount).toBe(EXPORT_DEAL_AMOUNT);
    expect(state.stations[targetId]!.cash).toBe(cashBefore[targetId]! + EXPORT_DEAL_AMOUNT);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });

  it('goodwillVisit needs an alive station and boosts exactly one reputation', () => {
    const visit = def('goodwillVisit');
    const state = createGame('we8-goodwill');
    for (const station of state.stations) station.alive = false;
    expect(visit.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[3]!.alive = true;
    expect(visit.condition?.(state)).toBe(true);
    const repBefore = state.stations.map((station) => station.reputation);
    const built = applyBuild(state, 'goodwillVisit');
    const targetId = built.params.stationId as number;
    expect([0, 3]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(state.stations[targetId]!.reputation).toBe(repBefore[targetId]! + GOODWILL_REPUTATION);
    for (const id of [1, 2]) {
      expect(state.stations[id]!.reputation).toBe(repBefore[id]!);
    }
  });

  it('signalUpgrade lifts the weakest-covered alive station', () => {
    const upgrade = def('signalUpgrade');
    const state = createGame('we8-signal');
    for (const station of state.stations) station.alive = false;
    expect(upgrade.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    state.stations[0]!.coverage = 0.3;
    state.stations[1]!.coverage = 0.9;
    state.stations[2]!.coverage = 0.6;
    expect(upgrade.condition?.(state)).toBe(true);
    const coverageBefore = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'signalUpgrade');
    expect(built.params.stationId).toBe(0);
    expect(built.params.station).toBe(state.stations[0]!.name);
    expect(state.stations[0]!.coverage).toBeCloseTo(
      coverageBefore[0]! + SIGNAL_UPGRADE_COVERAGE,
      10,
    );
    for (const id of [1, 2]) {
      expect(state.stations[id]!.coverage).toBeCloseTo(coverageBefore[id]!, 10);
    }
  });
});

describe('world events: batch 8 audience defs', () => {
  it('doubleBillNight needs an aired programme and tires every one of them', () => {
    const night = def('doubleBillNight');
    const state = createGame('we8-double');
    expect(night.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) state.catalogue[id]!.fatigue = 0;
    expect(night.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'doubleBillNight');
    expect(built.params).toEqual({ count: ids.length });
    for (const id of ids) {
      expect(state.catalogue[id]!.fatigue).toBeCloseTo(DOUBLE_BILL_FATIGUE, 10);
    }
  });

  it('showdownNight needs two aired programmes and swings two of them', () => {
    const showdown = def('showdownNight');
    const state = createGame('we8-showdown');
    expect(showdown.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) state.catalogue[id]!.popularity = 50;
    expect(showdown.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'showdownNight');
    const winnerId = built.params.winnerId as number;
    const loserId = built.params.loserId as number;
    expect(ids).toContain(winnerId);
    expect(ids).toContain(loserId);
    expect(winnerId).not.toBe(loserId);
    expect(built.params.winnerTitle).toBe(state.catalogue[winnerId]!.title);
    expect(built.params.loserTitle).toBe(state.catalogue[loserId]!.title);
    expect(state.catalogue[winnerId]!.popularity).toBe(50 + SHOWDOWN_WINNER_POPULARITY);
    expect(state.catalogue[loserId]!.popularity).toBe(50 + SHOWDOWN_LOSER_POPULARITY);
    for (const id of ids) {
      if (id !== winnerId && id !== loserId) {
        expect(state.catalogue[id]!.popularity).toBe(50);
      }
    }
  });
});

describe('world events: batch 8 news topics', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('scifiCraze')).toBe('market');
    expect(topicForKey('documentaryWave')).toBe('market');
    expect(topicForKey('fadFade')).toBe('market');
    expect(topicForKey('exportDeal')).toBe('finance');
    expect(topicForKey('goodwillVisit')).toBe('world');
    expect(topicForKey('doubleBillNight')).toBe('world');
    expect(topicForKey('signalUpgrade')).toBe('world');
    expect(topicForKey('showdownNight')).toBe('world');
  });
});
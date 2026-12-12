import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  CABLE_THEFT_LOSS,
  HORROR_WAVE_DELTA,
  OVERPLAY_BACKLASH_POPULARITY,
  SERIES_CRAZE_DELTA,
  SLEEPER_GENRE_DELTA,
  SOLIDARITY_CASH_CEILING,
  SOLIDARITY_GRANT,
  SOLIDARITY_MIN_DAY,
  SPRING_AD_SURGE_DAYS,
  SPRING_AD_SURGE_FACTOR,
  SPRING_AD_SURGE_MIN_DAY,
  TOWER_PERMIT_COVERAGE,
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

describe('world events: batch 7 genre defs', () => {
  it('seriesCraze lifts serie and nothing else', () => {
    const craze = def('seriesCraze');
    const state = createGame('we7-serie');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'seriesCraze');
    expect(built.params).toEqual({ genre: 'serie' });
    expect(state.genrePopularity.serie).toBeCloseTo(before.serie! + SERIES_CRAZE_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'serie') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
    expect(craze.durationDays).toBe(0);
  });

  it('horrorWave lifts horror and nothing else', () => {
    const wave = def('horrorWave');
    const state = createGame('we7-horror');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'horrorWave');
    expect(built.params).toEqual({ genre: 'horror' });
    expect(state.genrePopularity.horror).toBeCloseTo(before.horror! + HORROR_WAVE_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'horror') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
  });

  it('sleeperGenreRise lifts the least popular genre only', () => {
    const sleeper = def('sleeperGenreRise');
    const state = createGame('we7-genre');
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      state.genrePopularity[genre] = 50;
    }
    state.genrePopularity.drama = 20;
    const built = applyBuild(state, 'sleeperGenreRise');
    expect(built.params).toEqual({ genre: 'drama' });
    expect(state.genrePopularity.drama).toBe(20 + SLEEPER_GENRE_DELTA);
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      if (genre !== 'drama') expect(state.genrePopularity[genre]).toBe(50);
    }
    expect(sleeper.durationDays).toBe(0);
  });
});

describe('world events: batch 7 audience defs', () => {
  it('overplayBacklash needs an aired programme and dents the most fatigued one', () => {
    const backlash = def('overplayBacklash');
    const state = createGame('we7-overplay');
    expect(backlash.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    // Normalise fatigue and popularity, then make ids[0] the unique overplayed title.
    for (const id of ids) {
      state.catalogue[id]!.fatigue = 0;
      state.catalogue[id]!.popularity = 50;
    }
    state.catalogue[ids[0]!]!.fatigue = 6;
    state.catalogue[ids[1]!]!.fatigue = 2;
    expect(backlash.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'overplayBacklash');
    expect(built.params).toEqual({
      programmeId: ids[0]!,
      title: state.catalogue[ids[0]!]!.title,
    });
    expect(state.catalogue[ids[0]!]!.popularity).toBe(50 + OVERPLAY_BACKLASH_POPULARITY);
    for (const id of ids) {
      if (id !== ids[0]) {
        expect(state.catalogue[id]!.popularity).toBe(50);
      }
    }
  });

  it('towerHeightPermit needs an alive station and lifts exactly one', () => {
    const permit = def('towerHeightPermit');
    const state = createGame('we7-permit');
    for (const station of state.stations) station.alive = false;
    expect(permit.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[2]!.alive = true;
    expect(permit.condition?.(state)).toBe(true);
    const coverageBefore = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'towerHeightPermit');
    const targetId = built.params.stationId as number;
    expect([0, 2]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(state.stations[targetId]!.coverage).toBeCloseTo(
      coverageBefore[targetId]! + TOWER_PERMIT_COVERAGE,
      10,
    );
    for (const id of [1, 3]) {
      expect(state.stations[id]!.coverage).toBeCloseTo(coverageBefore[id]!, 10);
    }
  });
});

describe('world events: batch 7 cash defs', () => {
  it('cableTheft needs an alive station and bills exactly one', () => {
    const theft = def('cableTheft');
    const state = createGame('we7-theft');
    for (const station of state.stations) station.alive = false;
    expect(theft.condition?.(state)).toBe(false);
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(theft.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'cableTheft');
    const targetId = built.params.stationId as number;
    expect([1, 2]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(built.params.amount).toBe(CABLE_THEFT_LOSS);
    expect(state.stations[targetId]!.cash).toBe(cashBefore[targetId]! - CABLE_THEFT_LOSS);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });

  it('industrySolidarityFund aids only cash-strapped alive stations', () => {
    const fund = def('industrySolidarityFund');
    expect(fund.minDay).toBe(SOLIDARITY_MIN_DAY);
    const state = createGame('we7-solidarity');
    for (const station of state.stations) station.cash = SOLIDARITY_CASH_CEILING + 10_000;
    expect(fund.condition?.(state)).toBe(false);
    state.stations[0]!.cash = SOLIDARITY_CASH_CEILING - 5_000;
    state.stations[1]!.cash = SOLIDARITY_CASH_CEILING;
    state.stations[3]!.alive = false;
    state.stations[3]!.cash = 1_000;
    expect(fund.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'industrySolidarityFund');
    expect(built.params).toEqual({ amount: SOLIDARITY_GRANT, count: 1 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! + SOLIDARITY_GRANT);
    for (const id of [1, 2, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });
});

describe('world events: batch 7 market and metadata', () => {
  it('springAdSurge lifts ad revenue for a limited run', () => {
    const surge = def('springAdSurge');
    expect(surge.minDay).toBe(SPRING_AD_SURGE_MIN_DAY);
    expect(surge.durationDays).toBe(SPRING_AD_SURGE_DAYS);
    const state = createGame('we7-surge');
    const built = surge.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: SPRING_AD_SURGE_FACTOR });
    expect(built.params).toEqual({});
  });

  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('seriesCraze')).toBe('market');
    expect(topicForKey('horrorWave')).toBe('market');
    expect(topicForKey('sleeperGenreRise')).toBe('market');
    expect(topicForKey('overplayBacklash')).toBe('world');
    expect(topicForKey('cableTheft')).toBe('finance');
    expect(topicForKey('industrySolidarityFund')).toBe('finance');
    expect(topicForKey('towerHeightPermit')).toBe('world');
    expect(topicForKey('springAdSurge')).toBe('market');
  });
});
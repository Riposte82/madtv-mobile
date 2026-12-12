import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  CABLE_EXPANSION_COVERAGE,
  CABLE_EXPANSION_MIN_DAY,
  COMEDY_WAVE_DELTA,
  EMERGENCY_REPAIRS_COVERAGE,
  EMERGENCY_REPAIRS_COST,
  EMERGENCY_REPAIRS_MIN_DAY,
  FORMAT_REFRESH_RELIEF,
  HIT_MERCH_MIN_DAY,
  HIT_MERCH_ROYALTY,
  MAST_SABOTAGE_COVERAGE,
  MAST_SABOTAGE_MIN_DAY,
  MARKET_CONFUSION_DAYS,
  MARKET_CONFUSION_FACTOR,
  MARKET_CONFUSION_MIN_DAY,
  SYMPATHY_MIN_DAY,
  SYMPATHY_REPUTATION,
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

describe('world events: batch 5 coverage defs', () => {
  it('mastSabotage dents one alive masted station only', () => {
    const sabotage = def('mastSabotage');
    expect(sabotage.minDay).toBe(MAST_SABOTAGE_MIN_DAY);
    const state = createGame('we5-sabotage');
    expect(sabotage.condition?.(state)).toBe(false);
    state.stations[0]!.towerLevel = 2;
    state.stations[2]!.towerLevel = 3;
    state.stations[2]!.alive = false;
    expect(sabotage.condition?.(state)).toBe(true);
    const coverageBefore = state.stations[0]!.coverage;
    const built = applyBuild(state, 'mastSabotage');
    expect(built.params).toEqual({ stationId: 0, station: state.stations[0]!.name });
    expect(state.stations[0]!.coverage).toBeCloseTo(coverageBefore + MAST_SABOTAGE_COVERAGE, 10);
    expect(state.stations[1]!.coverage).toBeCloseTo(coverageBefore, 10);
  });

  it('mastSabotage picks the same station for identical seeds', () => {
    const prepare = (state: GameState) => {
      state.stations[0]!.towerLevel = 2;
      state.stations[1]!.towerLevel = 2;
      state.stations[2]!.towerLevel = 2;
    };
    const first = createGame('we5-sabotage-same');
    const second = createGame('we5-sabotage-same');
    prepare(first);
    prepare(second);
    expect(def('mastSabotage').build(first).params).toEqual(
      def('mastSabotage').build(second).params,
    );
  });

  it('cableExpansion lifts every alive non-satellite station', () => {
    const cable = def('cableExpansion');
    expect(cable.minDay).toBe(CABLE_EXPANSION_MIN_DAY);
    const state = createGame('we5-cable');
    state.stations[0]!.satellite = true;
    const coverageBefore = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'cableExpansion');
    expect(built.params).toEqual({ delta: CABLE_EXPANSION_COVERAGE, count: 3 });
    expect(state.stations[0]!.coverage).toBeCloseTo(coverageBefore[0]!, 10);
    for (const id of [1, 2, 3]) {
      expect(state.stations[id]!.coverage).toBeCloseTo(
        coverageBefore[id]! + CABLE_EXPANSION_COVERAGE,
        10,
      );
    }
  });

  it('cableExpansion stays out when every alive station has satellite', () => {
    const cable = def('cableExpansion');
    const state = createGame('we5-cable-sat');
    for (const station of state.stations) station.satellite = true;
    expect(cable.condition?.(state)).toBe(false);
    state.stations[0]!.satellite = false;
    state.stations[0]!.alive = false;
    expect(cable.condition?.(state)).toBe(false);
    state.stations[1]!.satellite = false;
    expect(cable.condition?.(state)).toBe(true);
  });

  it('emergencyRepairs bills only damaged alive stations', () => {
    const repairs = def('emergencyRepairs');
    expect(repairs.minDay).toBe(EMERGENCY_REPAIRS_MIN_DAY);
    const state = createGame('we5-repairs');
    // START_COVERAGE is 1.0, so the fresh market has nothing to repair.
    expect(repairs.condition?.(state)).toBe(false);
    state.stations[0]!.coverage = EMERGENCY_REPAIRS_COVERAGE - 0.1;
    state.stations[1]!.coverage = EMERGENCY_REPAIRS_COVERAGE - 0.05;
    state.stations[1]!.alive = false;
    state.stations[2]!.coverage = EMERGENCY_REPAIRS_COVERAGE;
    expect(repairs.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'emergencyRepairs');
    expect(built.params).toEqual({ amount: EMERGENCY_REPAIRS_COST, count: 1 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! - EMERGENCY_REPAIRS_COST);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });
});

describe('world events: batch 5 programme defs', () => {
  it('formatRefresh relieves the most exhausted aired show', () => {
    const refresh = def('formatRefresh');
    const state = createGame('we5-refresh');
    expect(refresh.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) state.catalogue[id]!.fatigue = 20;
    const tired = ids[0]!;
    state.catalogue[tired]!.fatigue = 60;
    expect(refresh.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'formatRefresh');
    expect(built.params).toEqual({
      programmeId: tired,
      title: state.catalogue[tired]!.title,
      relief: FORMAT_REFRESH_RELIEF,
    });
    expect(state.catalogue[tired]!.fatigue).toBe(60 - FORMAT_REFRESH_RELIEF);
    for (const id of ids) {
      if (id !== tired) expect(state.catalogue[id]!.fatigue).toBe(20);
    }
  });

  it('hitMerchandise pays the holder of the most popular licensed hit', () => {
    const merch = def('hitMerchandise');
    expect(merch.minDay).toBe(HIT_MERCH_MIN_DAY);
    const state = createGame('we5-merch');
    expect(merch.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    // A more popular but unheld title must not trigger the payout.
    state.catalogue[ids[1]!]!.popularity = 90;
    state.catalogue[ids[0]!]!.popularity = 70;
    state.catalogue[ids[0]!]!.heldBy = 2;
    expect(merch.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'hitMerchandise');
    expect(built.params).toEqual({
      programmeId: ids[0]!,
      title: state.catalogue[ids[0]!]!.title,
      stationId: 2,
      station: state.stations[2]!.name,
      amount: HIT_MERCH_ROYALTY,
    });
    expect(state.stations[2]!.cash).toBe(cashBefore[2]! + HIT_MERCH_ROYALTY);
    for (const id of [0, 1, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });
});

describe('world events: batch 5 market and reputation defs', () => {
  it('marketConfusion presses ad revenue down for a limited run', () => {
    const confusion = def('marketConfusion');
    expect(confusion.minDay).toBe(MARKET_CONFUSION_MIN_DAY);
    expect(confusion.durationDays).toBe(MARKET_CONFUSION_DAYS);
    const state = createGame('we5-confusion');
    const built = confusion.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: MARKET_CONFUSION_FACTOR });
    expect(built.params).toEqual({});
  });

  it('sympathyVotes lifts only alive single-mast stations', () => {
    const sympathy = def('sympathyVotes');
    expect(sympathy.minDay).toBe(SYMPATHY_MIN_DAY);
    const state = createGame('we5-sympathy');
    expect(sympathy.condition?.(state)).toBe(true);
    state.stations[1]!.towerLevel = 2;
    state.stations[3]!.alive = false;
    const reputationBefore = state.stations.map((station) => station.reputation);
    const built = applyBuild(state, 'sympathyVotes');
    expect(built.params).toEqual({ delta: SYMPATHY_REPUTATION, count: 2 });
    expect(state.stations[0]!.reputation).toBe(reputationBefore[0]! + SYMPATHY_REPUTATION);
    expect(state.stations[1]!.reputation).toBe(reputationBefore[1]!);
    expect(state.stations[2]!.reputation).toBe(reputationBefore[2]! + SYMPATHY_REPUTATION);
    expect(state.stations[3]!.reputation).toBe(reputationBefore[3]!);
  });

  it('comedyWave lifts comedy and nothing else', () => {
    const wave = def('comedyWave');
    const state = createGame('we5-comedy');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'comedyWave');
    expect(built.params).toEqual({ genre: 'comedy' });
    expect(state.genrePopularity.comedy).toBeCloseTo(before.comedy! + COMEDY_WAVE_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'comedy') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
  });
});

describe('world events: batch 5 metadata', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('mastSabotage')).toBe('world');
    expect(topicForKey('cableExpansion')).toBe('world');
    expect(topicForKey('formatRefresh')).toBe('production');
    expect(topicForKey('hitMerchandise')).toBe('finance');
    expect(topicForKey('emergencyRepairs')).toBe('finance');
    expect(topicForKey('marketConfusion')).toBe('market');
    expect(topicForKey('sympathyVotes')).toBe('rivals');
    expect(topicForKey('comedyWave')).toBe('market');
  });
});
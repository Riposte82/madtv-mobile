import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  AD_WAR_DAYS,
  AD_WAR_FACTOR,
  AD_WAR_LEGAL_COST,
  AD_WAR_MIN_DAY,
  FATIGUE_LEVY_COST,
  FATIGUE_LEVY_MIN_DAY,
  FATIGUE_LEVY_THRESHOLD,
  INVESTOR_GRANT_CASH_FLOOR,
  INVESTOR_GRANT_COVERAGE,
  INVESTOR_GRANT_MIN_DAY,
  LATE_NIGHT_SLEEPER_POPULARITY,
  RIVAL_SUBSIDY_AMOUNT,
  SIGNAL_RACE_GAIN,
  SIGNAL_RACE_LOSS,
  TREND_JACKER_POPULARITY,
  UNDERDOG_FUND_GRANT,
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

describe('world events: batch 9 audience defs', () => {
  it('lateNightSleeper needs an aired programme and lifts the least-aired one', () => {
    const sleeper = def('lateNightSleeper');
    const state = createGame('we9-sleeper');
    expect(sleeper.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    // Distinct counts: first id most-aired, last id least-aired.
    ids.forEach((id, index) => {
      state.catalogue[id]!.broadcastCount = ids.length - index;
      state.catalogue[id]!.popularity = 50;
    });
    expect(sleeper.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'lateNightSleeper');
    const leastId = ids[ids.length - 1]!;
    expect(built.params.programmeId).toBe(leastId);
    expect(built.params.title).toBe(state.catalogue[leastId]!.title);
    expect(state.catalogue[leastId]!.popularity).toBe(50 + LATE_NIGHT_SLEEPER_POPULARITY);
    for (const id of ids.slice(0, -1)) {
      expect(state.catalogue[id]!.popularity).toBe(50);
    }
    expect(sleeper.durationDays).toBe(0);
  });

  it('trendJackers lifts every aired title of the hottest genre', () => {
    const jackers = def('trendJackers');
    const state = createGame('we9-trends');
    expect(jackers.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) {
      state.catalogue[id]!.popularity = 50;
      state.catalogue[id]!.genre = 'horror';
    }
    state.catalogue[ids[0]!]!.genre = 'comedy';
    state.catalogue[ids[1]!]!.genre = 'comedy';
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      state.genrePopularity[genre] = 50;
    }
    state.genrePopularity.comedy = 80;
    expect(jackers.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'trendJackers');
    expect(built.params).toEqual({ genre: 'comedy', count: 2 });
    expect(state.catalogue[ids[0]!]!.popularity).toBe(50 + TREND_JACKER_POPULARITY);
    expect(state.catalogue[ids[1]!]!.popularity).toBe(50 + TREND_JACKER_POPULARITY);
    for (const id of ids.slice(2)) {
      expect(state.catalogue[id]!.popularity).toBe(50);
    }
  });
});

describe('world events: batch 9 station defs', () => {
  it('rivalSubsidy needs two alive stations and transfers cash zero-sum', () => {
    const subsidy = def('rivalSubsidy');
    const state = createGame('we9-subsidy');
    for (const station of state.stations) station.alive = false;
    expect(subsidy.condition?.(state)).toBe(false);
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(subsidy.condition?.(state)).toBe(true);
    state.stations[1]!.cash = 5_000;
    state.stations[2]!.cash = 1_000;
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'rivalSubsidy');
    expect(built.params).toEqual({
      donorId: 1,
      donor: state.stations[1]!.name,
      receiverId: 2,
      receiver: state.stations[2]!.name,
      amount: RIVAL_SUBSIDY_AMOUNT,
    });
    expect(state.stations[1]!.cash).toBe(5_000 - RIVAL_SUBSIDY_AMOUNT);
    expect(state.stations[2]!.cash).toBe(1_000 + RIVAL_SUBSIDY_AMOUNT);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });

  it('signalRace needs two alive stations and duels them on coverage', () => {
    const race = def('signalRace');
    const state = createGame('we9-race');
    for (const station of state.stations) station.alive = false;
    expect(race.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(race.condition?.(state)).toBe(true);
    state.stations[0]!.cash = 9_000;
    state.stations[1]!.cash = 2_000;
    state.stations[2]!.cash = 5_000;
    state.stations[0]!.coverage = 0.9;
    state.stations[1]!.coverage = 0.9;
    state.stations[2]!.coverage = 0.6;
    const built = applyBuild(state, 'signalRace');
    expect(built.params).toEqual({
      leaderId: 0,
      leader: state.stations[0]!.name,
      laggardId: 1,
      laggard: state.stations[1]!.name,
    });
    expect(state.stations[0]!.coverage).toBeCloseTo(0.9 + SIGNAL_RACE_GAIN, 10);
    expect(state.stations[1]!.coverage).toBeCloseTo(0.9 + SIGNAL_RACE_LOSS, 10);
    expect(state.stations[2]!.coverage).toBeCloseTo(0.6, 10);
  });

  it('underdogFund pays the weakest-reputation alive station', () => {
    const fund = def('underdogFund');
    const state = createGame('we9-underdog');
    for (const station of state.stations) station.alive = false;
    expect(fund.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[3]!.alive = true;
    expect(fund.condition?.(state)).toBe(true);
    state.stations[0]!.reputation = 20;
    state.stations[3]!.reputation = 60;
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'underdogFund');
    expect(built.params.stationId).toBe(0);
    expect(built.params.station).toBe(state.stations[0]!.name);
    expect(built.params.amount).toBe(UNDERDOG_FUND_GRANT);
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! + UNDERDOG_FUND_GRANT);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });

  it('investorGrant expands coverage of every cash-rich station', () => {
    const grant = def('investorGrant');
    expect(grant.minDay).toBe(INVESTOR_GRANT_MIN_DAY);
    const state = createGame('we9-invest');
    for (const station of state.stations) {
      station.cash = 10_000;
      station.coverage = 0.5;
    }
    expect(grant.condition?.(state)).toBe(false);
    state.stations[1]!.cash = INVESTOR_GRANT_CASH_FLOOR + 10_000;
    state.stations[2]!.cash = INVESTOR_GRANT_CASH_FLOOR + 40_000;
    expect(grant.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'investorGrant');
    expect(built.params).toEqual({ delta: INVESTOR_GRANT_COVERAGE, count: 2 });
    expect(state.stations[1]!.coverage).toBeCloseTo(0.5 + INVESTOR_GRANT_COVERAGE, 10);
    expect(state.stations[2]!.coverage).toBeCloseTo(0.5 + INVESTOR_GRANT_COVERAGE, 10);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.coverage).toBeCloseTo(0.5, 10);
    }
  });

  it('fatigueLevy bills each holder of worn-out licensed hits once', () => {
    const levy = def('fatigueLevy');
    expect(levy.minDay).toBe(FATIGUE_LEVY_MIN_DAY);
    const state = createGame('we9-levy');
    const ids = state.catalogue.slice(0, 3).map((entry) => entry.id);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    for (const id of ids) {
      state.catalogue[id]!.broadcastCount = 1;
      state.catalogue[id]!.heldBy = null;
      state.catalogue[id]!.fatigue = 0;
    }
    expect(levy.condition?.(state)).toBe(false);
    state.catalogue[ids[0]!]!.heldBy = 1;
    state.catalogue[ids[0]!]!.fatigue = FATIGUE_LEVY_THRESHOLD + 10;
    state.catalogue[ids[1]!]!.heldBy = 2;
    state.catalogue[ids[1]!]!.fatigue = FATIGUE_LEVY_THRESHOLD + 5;
    // Second worn-out title from station 1 must not bill it twice.
    state.catalogue[ids[2]!]!.heldBy = 1;
    state.catalogue[ids[2]!]!.fatigue = FATIGUE_LEVY_THRESHOLD + 20;
    expect(levy.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'fatigueLevy');
    expect(built.params).toEqual({ amount: FATIGUE_LEVY_COST, count: 2 });
    expect(state.stations[1]!.cash).toBe(cashBefore[1]! - FATIGUE_LEVY_COST);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]! - FATIGUE_LEVY_COST);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });

  it('adWar dents the ad market and bills one station in the same build', () => {
    const war = def('adWar');
    expect(war.minDay).toBe(AD_WAR_MIN_DAY);
    expect(war.durationDays).toBe(AD_WAR_DAYS);
    const state = createGame('we9-adwar');
    for (const station of state.stations) station.alive = false;
    expect(war.condition?.(state)).toBe(false);
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(war.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'adWar');
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: AD_WAR_FACTOR });
    const targetId = built.params.stationId as number;
    expect([1, 2]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(built.params.amount).toBe(AD_WAR_LEGAL_COST);
    expect(state.stations[targetId]!.cash).toBe(cashBefore[targetId]! - AD_WAR_LEGAL_COST);
    const otherId = targetId === 1 ? 2 : 1;
    expect(state.stations[otherId]!.cash).toBe(cashBefore[otherId]!);
  });
});

describe('world events: batch 9 news topics', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('lateNightSleeper')).toBe('world');
    expect(topicForKey('trendJackers')).toBe('market');
    expect(topicForKey('rivalSubsidy')).toBe('rivals');
    expect(topicForKey('signalRace')).toBe('rivals');
    expect(topicForKey('underdogFund')).toBe('finance');
    expect(topicForKey('investorGrant')).toBe('finance');
    expect(topicForKey('fatigueLevy')).toBe('finance');
    expect(topicForKey('adWar')).toBe('market');
  });
});

describe('world events: batch 9 registry', () => {
  it('keeps every def id unique across the full registry', () => {
    const ids = WORLD_EVENT_DEFS.map((entry) => entry.id);
    expect(ids.length).toBe(80);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of [
      'lateNightSleeper',
      'trendJackers',
      'rivalSubsidy',
      'signalRace',
      'underdogFund',
      'investorGrant',
      'fatigueLevy',
      'adWar',
    ]) {
      expect(ids).toContain(id);
    }
  });
});
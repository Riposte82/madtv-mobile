import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  CRITIC_DISCOVERY_POPULARITY,
  CULTURAL_GRANT_AMOUNT,
  CULTURAL_GRANT_MIN_DAY,
  CULTURAL_GRANT_REPUTATION,
  FEUD_LEADER_DELTA,
  FEUD_UNDERDOG_DELTA,
  MAST_MAINTENANCE_FEE,
  MAST_MAINTENANCE_LEVEL,
  MAST_MAINTENANCE_MIN_DAY,
  RETRO_REVIVAL_DELTA,
  SPONSOR_BOYCOTT_DAYS,
  SPONSOR_BOYCOTT_FACTOR,
  SPONSOR_BOYCOTT_MIN_DAY,
  TALENT_AUCTION_CASH_FLOOR,
  TALENT_AUCTION_COST,
  TALENT_AUCTION_MIN_DAY,
  UPLINK_GLITCH_COVERAGE,
  UPLINK_GLITCH_MIN_DAY,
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

describe('world events: batch 4 market defs', () => {
  it('sponsorBoycott presses ad revenue down for a limited run', () => {
    const boycott = def('sponsorBoycott');
    expect(boycott.minDay).toBe(SPONSOR_BOYCOTT_MIN_DAY);
    expect(boycott.durationDays).toBe(SPONSOR_BOYCOTT_DAYS);
    const state = createGame('we4-boycott');
    const built = boycott.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: SPONSOR_BOYCOTT_FACTOR });
    expect(built.params).toEqual({});
  });

  it('retroRevival lifts the weakest genre only', () => {
    const state = createGame('we4-retro');
    for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
      state.genrePopularity[genre] = 50;
    }
    state.genrePopularity.horror = 20;
    const built = applyBuild(state, 'retroRevival');
    expect(built.params).toEqual({ genre: 'horror' });
    expect(state.genrePopularity.horror).toBe(20 + RETRO_REVIVAL_DELTA);
    expect(state.genrePopularity.kids).toBe(50);
  });
});

describe('world events: batch 4 finance defs', () => {
  it('culturalGrant pays only alive high-prestige stations', () => {
    const grant = def('culturalGrant');
    expect(grant.minDay).toBe(CULTURAL_GRANT_MIN_DAY);
    const state = createGame('we4-grant');
    expect(grant.condition?.(state)).toBe(false);
    state.stations[0]!.reputation = 60;
    state.stations[1]!.reputation = 80;
    state.stations[1]!.alive = false;
    expect(grant.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'culturalGrant');
    expect(built.params).toEqual({ amount: CULTURAL_GRANT_AMOUNT, count: 1 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! + CULTURAL_GRANT_AMOUNT);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });

  it('mastMaintenanceFee bills only alive stations with a mast upgrade', () => {
    const fee = def('mastMaintenanceFee');
    expect(fee.minDay).toBe(MAST_MAINTENANCE_MIN_DAY);
    const state = createGame('we4-mast');
    expect(fee.condition?.(state)).toBe(false);
    state.stations[0]!.towerLevel = MAST_MAINTENANCE_LEVEL;
    state.stations[1]!.towerLevel = MAST_MAINTENANCE_LEVEL + 1;
    state.stations[2]!.towerLevel = MAST_MAINTENANCE_LEVEL;
    state.stations[2]!.alive = false;
    expect(fee.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'mastMaintenanceFee');
    expect(built.params).toEqual({ amount: MAST_MAINTENANCE_FEE, count: 2 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! - MAST_MAINTENANCE_FEE);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]! - MAST_MAINTENANCE_FEE);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });

  it('talentAuction takes cash only from the wealthiest alive station', () => {
    const auction = def('talentAuction');
    expect(auction.minDay).toBe(TALENT_AUCTION_MIN_DAY);
    const broke = createGame('we4-auction-broke');
    for (const station of broke.stations) station.cash = TALENT_AUCTION_CASH_FLOOR - 1;
    expect(auction.condition?.(broke)).toBe(false);
    const state = createGame('we4-auction');
    expect(auction.condition?.(state)).toBe(true);
    state.stations[0]!.cash = 900_000;
    state.stations[0]!.alive = false;
    state.stations[1]!.cash = 300_000;
    state.stations[2]!.cash = 400_000;
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'talentAuction');
    expect(built.params).toEqual({
      stationId: 2,
      station: state.stations[2]!.name,
      amount: TALENT_AUCTION_COST,
    });
    expect(state.stations[2]!.cash).toBe(cashBefore[2]! - TALENT_AUCTION_COST);
    expect(state.stations[0]!.cash).toBe(cashBefore[0]!);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });
});

describe('world events: batch 4 station and reputation defs', () => {
  it('uplinkGlitch hits one alive satellite station only', () => {
    const glitch = def('uplinkGlitch');
    expect(glitch.minDay).toBe(UPLINK_GLITCH_MIN_DAY);
    const state = createGame('we4-glitch');
    expect(glitch.condition?.(state)).toBe(false);
    state.stations[0]!.satellite = true;
    state.stations[2]!.satellite = true;
    state.stations[2]!.alive = false;
    expect(glitch.condition?.(state)).toBe(true);
    const coverageBefore = state.stations[0]!.coverage;
    const built = applyBuild(state, 'uplinkGlitch');
    expect(built.params).toEqual({ stationId: 0, station: state.stations[0]!.name });
    expect(state.stations[0]!.coverage).toBeCloseTo(coverageBefore + UPLINK_GLITCH_COVERAGE, 10);
    expect(state.stations[2]!.coverage).toBeCloseTo(coverageBefore, 10);
  });

  it('uplinkGlitch picks the same station for identical seeds', () => {
    const prepare = (state: GameState) => {
      state.stations[0]!.satellite = true;
      state.stations[1]!.satellite = true;
      state.stations[2]!.satellite = true;
    };
    const first = createGame('we4-glitch-same');
    const second = createGame('we4-glitch-same');
    prepare(first);
    prepare(second);
    expect(def('uplinkGlitch').build(first).params).toEqual(
      def('uplinkGlitch').build(second).params,
    );
  });

  it('criticDiscovery boosts the least popular aired show', () => {
    const critic = def('criticDiscovery');
    const state = createGame('we4-critic');
    expect(critic.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) state.catalogue[id]!.popularity = 30;
    const weak = ids[0]!;
    state.catalogue[weak]!.popularity = 10;
    expect(critic.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'criticDiscovery');
    expect(built.params).toEqual({
      programmeId: weak,
      title: state.catalogue[weak]!.title,
    });
    expect(state.catalogue[weak]!.popularity).toBe(10 + CRITIC_DISCOVERY_POPULARITY);
    for (const id of ids) {
      if (id !== weak) expect(state.catalogue[id]!.popularity).toBe(30);
    }
  });

  it('feudOfWeek dents the prestige leader and lifts the challenger', () => {
    const feud = def('feudOfWeek');
    const alone = createGame('we4-feud-alone');
    alone.stations[1]!.alive = false;
    alone.stations[2]!.alive = false;
    alone.stations[3]!.alive = false;
    expect(feud.condition?.(alone)).toBe(false);
    const state = createGame('we4-feud');
    expect(feud.condition?.(state)).toBe(true);
    state.stations[0]!.reputation = 40;
    state.stations[1]!.reputation = 70;
    state.stations[2]!.reputation = 60;
    state.stations[3]!.reputation = 90;
    state.stations[3]!.alive = false;
    const built = applyBuild(state, 'feudOfWeek');
    expect(built.params).toEqual({
      leaderId: 1,
      leader: state.stations[1]!.name,
      underdogId: 2,
      underdog: state.stations[2]!.name,
    });
    expect(state.stations[1]!.reputation).toBe(70 + FEUD_LEADER_DELTA);
    expect(state.stations[2]!.reputation).toBe(60 + FEUD_UNDERDOG_DELTA);
    expect(state.stations[0]!.reputation).toBe(40);
    expect(state.stations[3]!.reputation).toBe(90);
  });
});

describe('world events: batch 4 metadata', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('sponsorBoycott')).toBe('market');
    expect(topicForKey('culturalGrant')).toBe('finance');
    expect(topicForKey('uplinkGlitch')).toBe('world');
    expect(topicForKey('retroRevival')).toBe('market');
    expect(topicForKey('mastMaintenanceFee')).toBe('finance');
    expect(topicForKey('talentAuction')).toBe('finance');
    expect(topicForKey('criticDiscovery')).toBe('world');
    expect(topicForKey('feudOfWeek')).toBe('rivals');
  });
});
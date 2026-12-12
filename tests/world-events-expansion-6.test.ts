import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  CHARITY_CASH_FLOOR,
  CHARITY_COST,
  CHARITY_MIN_DAY,
  CHARITY_REPUTATION,
  HOLIDAY_RUSH_DAYS,
  HOLIDAY_RUSH_FACTOR,
  HOLIDAY_RUSH_MIN_DAY,
  MUSIC_VIDEO_DELTA,
  RAIN_FADE_COVERAGE,
  RAIN_FADE_MIN_DAY,
  ROYAL_WEDDING_DELTA,
  SLEEPER_HIT_POPULARITY,
  TAX_AUDIT_CASH_CEILING,
  TAX_AUDIT_COST,
  TAX_AUDIT_MIN_DAY,
  VIDEO_RENTAL_FEE,
  VIDEO_RENTAL_MIN_DAY,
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

describe('world events: batch 6 genre defs', () => {
  it('royalWedding lifts news and nothing else', () => {
    const wedding = def('royalWedding');
    const state = createGame('we6-wedding');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'royalWedding');
    expect(built.params).toEqual({ genre: 'news' });
    expect(state.genrePopularity.news).toBeCloseTo(before.news! + ROYAL_WEDDING_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'news') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
  });

  it('musicVideoBoom lifts music and nothing else', () => {
    const boom = def('musicVideoBoom');
    const state = createGame('we6-music');
    const before = { ...state.genrePopularity };
    const built = applyBuild(state, 'musicVideoBoom');
    expect(built.params).toEqual({ genre: 'music' });
    expect(state.genrePopularity.music).toBeCloseTo(before.music! + MUSIC_VIDEO_DELTA, 10);
    for (const genre of Object.keys(before) as (keyof typeof before)[]) {
      if (genre !== 'music') expect(state.genrePopularity[genre]).toBe(before[genre]);
    }
  });
});

describe('world events: batch 6 cash defs', () => {
  it('videoRentalFees needs an aired held title', () => {
    const rental = def('videoRentalFees');
    expect(rental.minDay).toBe(VIDEO_RENTAL_MIN_DAY);
    const state = createGame('we6-rental');
    expect(rental.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(rental.condition?.(state)).toBe(false);
    state.catalogue[ids[0]!]!.heldBy = 1;
    expect(rental.condition?.(state)).toBe(true);
  });

  it('videoRentalFees aggregates fees per holder station', () => {
    const rental = def('videoRentalFees');
    const state = createGame('we6-rental-aggregate');
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    state.catalogue[ids[0]!]!.heldBy = 2;
    state.catalogue[ids[1]!]!.heldBy = 2;
    state.catalogue[ids[2]!]!.heldBy = 1;
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'videoRentalFees');
    expect(built.params).toEqual({ amount: VIDEO_RENTAL_FEE, count: 2 });
    expect(state.stations[1]!.cash).toBe(cashBefore[1]! + VIDEO_RENTAL_FEE);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]! + 2 * VIDEO_RENTAL_FEE);
    for (const id of [0, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
    }
  });

  it('charityTelethon gates on the cash floor and buys reputation', () => {
    const telethon = def('charityTelethon');
    expect(telethon.minDay).toBe(CHARITY_MIN_DAY);
    const state = createGame('we6-charity');
    for (const station of state.stations) station.cash = CHARITY_CASH_FLOOR - 1;
    expect(telethon.condition?.(state)).toBe(false);
    state.stations[0]!.cash = CHARITY_CASH_FLOOR + 30_000;
    state.stations[1]!.cash = CHARITY_CASH_FLOOR;
    state.stations[3]!.alive = false;
    state.stations[3]!.cash = CHARITY_CASH_FLOOR + 40_000;
    expect(telethon.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const reputationBefore = state.stations.map((station) => station.reputation);
    const built = applyBuild(state, 'charityTelethon');
    expect(built.params).toEqual({ amount: CHARITY_COST, count: 2 });
    for (const id of [0, 1]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]! - CHARITY_COST);
      expect(state.stations[id]!.reputation).toBe(reputationBefore[id]! + CHARITY_REPUTATION);
    }
    for (const id of [2, 3]) {
      expect(state.stations[id]!.cash).toBe(cashBefore[id]!);
      expect(state.stations[id]!.reputation).toBe(reputationBefore[id]!);
    }
  });

  it('taxAudit hits only cash-strapped alive stations', () => {
    const audit = def('taxAudit');
    expect(audit.minDay).toBe(TAX_AUDIT_MIN_DAY);
    const state = createGame('we6-audit');
    for (const station of state.stations) station.cash = TAX_AUDIT_CASH_CEILING + 10_000;
    expect(audit.condition?.(state)).toBe(false);
    state.stations[0]!.cash = TAX_AUDIT_CASH_CEILING - 5_000;
    state.stations[1]!.cash = TAX_AUDIT_CASH_CEILING;
    state.stations[3]!.alive = false;
    state.stations[3]!.cash = 1_000;
    expect(audit.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'taxAudit');
    expect(built.params).toEqual({ amount: TAX_AUDIT_COST, count: 1 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! - TAX_AUDIT_COST);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });
});

describe('world events: batch 6 audience defs', () => {
  it('sleeperHit needs an aired programme and lifts the least popular one', () => {
    const sleeper = def('sleeperHit');
    const state = createGame('we6-sleeper');
    expect(sleeper.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    // Normalise every aired title, then make ids[1] the unique least popular.
    for (const id of ids) state.catalogue[id]!.popularity = 50;
    state.catalogue[ids[0]!]!.popularity = 80;
    state.catalogue[ids[1]!]!.popularity = 20;
    expect(sleeper.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'sleeperHit');
    expect(built.params).toEqual({
      programmeId: ids[1]!,
      title: state.catalogue[ids[1]!]!.title,
    });
    expect(state.catalogue[ids[1]!]!.popularity).toBe(20 + SLEEPER_HIT_POPULARITY);
    expect(state.catalogue[ids[0]!]!.popularity).toBe(80);
    for (const id of ids) {
      if (id !== ids[0] && id !== ids[1]) {
        expect(state.catalogue[id]!.popularity).toBe(50);
      }
    }
  });

  it('rainFade dents every alive satellite station', () => {
    const fade = def('rainFade');
    expect(fade.minDay).toBe(RAIN_FADE_MIN_DAY);
    const state = createGame('we6-fade');
    expect(fade.condition?.(state)).toBe(false);
    state.stations[0]!.satellite = true;
    state.stations[1]!.satellite = true;
    state.stations[2]!.alive = false;
    state.stations[2]!.satellite = true;
    expect(fade.condition?.(state)).toBe(true);
    const coverageBefore = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'rainFade');
    expect(built.params).toEqual({ count: 2 });
    expect(state.stations[0]!.coverage).toBeCloseTo(
      coverageBefore[0]! + RAIN_FADE_COVERAGE,
      10,
    );
    expect(state.stations[1]!.coverage).toBeCloseTo(
      coverageBefore[1]! + RAIN_FADE_COVERAGE,
      10,
    );
    expect(state.stations[2]!.coverage).toBeCloseTo(coverageBefore[2]!, 10);
    expect(state.stations[3]!.coverage).toBeCloseTo(coverageBefore[3]!, 10);
  });
});

describe('world events: batch 6 market and metadata', () => {
  it('holidayAdRush lifts ad revenue for a limited run', () => {
    const rush = def('holidayAdRush');
    expect(rush.minDay).toBe(HOLIDAY_RUSH_MIN_DAY);
    expect(rush.durationDays).toBe(HOLIDAY_RUSH_DAYS);
    const state = createGame('we6-rush');
    const built = rush.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: HOLIDAY_RUSH_FACTOR });
    expect(built.params).toEqual({});
  });

  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('royalWedding')).toBe('world');
    expect(topicForKey('musicVideoBoom')).toBe('market');
    expect(topicForKey('videoRentalFees')).toBe('finance');
    expect(topicForKey('charityTelethon')).toBe('world');
    expect(topicForKey('taxAudit')).toBe('finance');
    expect(topicForKey('sleeperHit')).toBe('production');
    expect(topicForKey('rainFade')).toBe('world');
    expect(topicForKey('holidayAdRush')).toBe('market');
  });
});
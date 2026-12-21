import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  AD_BOYCOTT_DAYS,
  AD_BOYCOTT_FACTOR,
  AD_BOYCOTT_MIN_DAY,
  AD_BOYCOTT_REPUTATION,
  BAD_PRESS_BAND,
  BAD_PRESS_REPUTATION,
  DEBT_FORGIVENESS_AMOUNT,
  DEBT_FORGIVENESS_MIN_DAY,
  FRESH_REBOOT_RELIEF,
  FRESH_REBOOT_THRESHOLD,
  GENRE_GLUT_POPULARITY,
  QUALITY_PURGE_BAND,
  QUALITY_PURGE_DELTA,
  SPECTRUM_TAX_COVERAGE,
  SPECTRUM_TAX_DELTA,
  SPECTRUM_TAX_MIN_DAY,
  SPONSOR_INCENTIVE_AMOUNT,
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

function setAllGenrePopularity(state: GameState, value: number): void {
  for (const genre of Object.keys(state.genrePopularity) as (keyof typeof state.genrePopularity)[]) {
    state.genrePopularity[genre] = value;
  }
}

describe('world events: batch 10 audience defs', () => {
  it('genreGlut needs an aired programme and hits the coldest genre', () => {
    const glut = def('genreGlut');
    const state = createGame('we10-glut');
    expect(glut.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    setAllGenrePopularity(state, 50);
    state.genrePopularity.music = 10;
    for (const id of ids) {
      state.catalogue[id]!.popularity = 50;
      state.catalogue[id]!.genre = 'music';
    }
    // One aired title outside the cold genre must be spared.
    state.catalogue[ids[0]!]!.genre = 'comedy';
    expect(glut.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'genreGlut');
    expect(built.params).toEqual({ genre: 'music', count: ids.length - 1 });
    for (const id of ids.slice(1)) {
      expect(state.catalogue[id]!.popularity).toBe(50 + GENRE_GLUT_POPULARITY);
    }
    expect(state.catalogue[ids[0]!]!.popularity).toBe(50);
    expect(glut.durationDays).toBe(0);
  });

  it('freshReboot only triggers on worn-out titles and relieves all of them', () => {
    const reboot = def('freshReboot');
    const state = createGame('we10-reboot');
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) {
      state.catalogue[id]!.fatigue = FRESH_REBOOT_THRESHOLD - 1;
    }
    expect(reboot.condition?.(state)).toBe(false);
    state.catalogue[ids[0]!]!.fatigue = FRESH_REBOOT_THRESHOLD + 10;
    state.catalogue[ids[1]!]!.fatigue = FRESH_REBOOT_THRESHOLD;
    expect(reboot.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'freshReboot');
    expect(built.params).toEqual({ relief: FRESH_REBOOT_RELIEF, count: 2 });
    expect(state.catalogue[ids[0]!]!.fatigue).toBe(FRESH_REBOOT_THRESHOLD + 10 - FRESH_REBOOT_RELIEF);
    expect(state.catalogue[ids[1]!]!.fatigue).toBe(FRESH_REBOOT_THRESHOLD - FRESH_REBOOT_RELIEF);
    for (const id of ids.slice(2)) {
      expect(state.catalogue[id]!.fatigue).toBe(FRESH_REBOOT_THRESHOLD - 1);
    }
  });

  it('qualityPurge only strips already-unpopular aired titles', () => {
    const purge = def('qualityPurge');
    const state = createGame('we10-purge');
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) {
      state.catalogue[id]!.popularity = QUALITY_PURGE_BAND + 5;
    }
    expect(purge.condition?.(state)).toBe(false);
    state.catalogue[ids[0]!]!.popularity = QUALITY_PURGE_BAND - 1;
    state.catalogue[ids[1]!]!.popularity = 10;
    expect(purge.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'qualityPurge');
    expect(built.params).toEqual({ delta: QUALITY_PURGE_DELTA, count: 2 });
    expect(state.catalogue[ids[0]!]!.popularity).toBe(QUALITY_PURGE_BAND - 1 + QUALITY_PURGE_DELTA);
    expect(state.catalogue[ids[1]!]!.popularity).toBe(10 + QUALITY_PURGE_DELTA);
    for (const id of ids.slice(2)) {
      expect(state.catalogue[id]!.popularity).toBe(QUALITY_PURGE_BAND + 5);
    }
  });
});

describe('world events: batch 10 station defs', () => {
  it('debtForgiveness clears part of the red for insolvent stations only', () => {
    const forgiveness = def('debtForgiveness');
    expect(forgiveness.minDay).toBe(DEBT_FORGIVENESS_MIN_DAY);
    const state = createGame('we10-forgive');
    for (const station of state.stations) station.alive = false;
    expect(forgiveness.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    state.stations[0]!.cash = -500;
    state.stations[1]!.cash = 0;
    state.stations[2]!.cash = 8_000;
    expect(forgiveness.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'debtForgiveness');
    expect(built.params).toEqual({ amount: DEBT_FORGIVENESS_AMOUNT, count: 1 });
    expect(state.stations[0]!.cash).toBe(-500 + DEBT_FORGIVENESS_AMOUNT);
    expect(state.stations[1]!.cash).toBe(0);
    expect(state.stations[2]!.cash).toBe(8_000);
  });

  it('badPressSympathy lifts only stations below the band', () => {
    const sympathy = def('badPressSympathy');
    const state = createGame('we10-sympathy');
    for (const station of state.stations) station.alive = false;
    expect(sympathy.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    state.stations[0]!.reputation = BAD_PRESS_BAND - 1;
    state.stations[1]!.reputation = BAD_PRESS_BAND;
    state.stations[2]!.reputation = 70;
    expect(sympathy.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'badPressSympathy');
    expect(built.params).toEqual({ delta: BAD_PRESS_REPUTATION, count: 1 });
    expect(state.stations[0]!.reputation).toBe(BAD_PRESS_BAND - 1 + BAD_PRESS_REPUTATION);
    expect(state.stations[1]!.reputation).toBe(BAD_PRESS_BAND);
    expect(state.stations[2]!.reputation).toBe(70);
  });

  it('adBoycottScandal dents the ad market and dings one station', () => {
    const boycott = def('adBoycottScandal');
    expect(boycott.minDay).toBe(AD_BOYCOTT_MIN_DAY);
    expect(boycott.durationDays).toBe(AD_BOYCOTT_DAYS);
    const state = createGame('we10-boycott');
    for (const station of state.stations) station.alive = false;
    expect(boycott.condition?.(state)).toBe(false);
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    expect(boycott.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'adBoycottScandal');
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: AD_BOYCOTT_FACTOR });
    const targetId = built.params.stationId as number;
    expect([1, 2]).toContain(targetId);
    expect(built.params.station).toBe(state.stations[targetId]!.name);
    expect(state.stations[targetId]!.reputation).toBe(50 + AD_BOYCOTT_REPUTATION);
    const otherId = targetId === 1 ? 2 : 1;
    expect(state.stations[otherId]!.reputation).toBe(50);
  });

  it('spectrumTax trims only stations beyond the standard footprint', () => {
    const tax = def('spectrumTax');
    expect(tax.minDay).toBe(SPECTRUM_TAX_MIN_DAY);
    const state = createGame('we10-spectrum');
    for (const station of state.stations) {
      station.alive = false;
      station.coverage = 1.2;
    }
    expect(tax.condition?.(state)).toBe(false);
    state.stations[0]!.alive = true;
    state.stations[1]!.alive = true;
    state.stations[2]!.alive = true;
    state.stations[0]!.coverage = SPECTRUM_TAX_COVERAGE;
    state.stations[1]!.coverage = SPECTRUM_TAX_COVERAGE + 0.5;
    state.stations[2]!.coverage = SPECTRUM_TAX_COVERAGE + 1.5;
    expect(tax.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'spectrumTax');
    expect(built.params).toEqual({ count: 2 });
    expect(state.stations[0]!.coverage).toBeCloseTo(SPECTRUM_TAX_COVERAGE, 10);
    expect(state.stations[1]!.coverage).toBeCloseTo(SPECTRUM_TAX_COVERAGE + 0.5 + SPECTRUM_TAX_DELTA, 10);
    expect(state.stations[2]!.coverage).toBeCloseTo(SPECTRUM_TAX_COVERAGE + 1.5 + SPECTRUM_TAX_DELTA, 10);
  });

  it('sponsorIncentive pays each producing station once', () => {
    const incentive = def('sponsorIncentive');
    const state = createGame('we10-sponsor');
    expect(incentive.condition?.(state)).toBe(false);
    state.productions.push(
      { id: 1, stationId: 0, tier: 'mid', genre: 'comedy', startedDay: 1, endsDay: 5 },
      { id: 2, stationId: 0, tier: 'low', genre: 'kids', startedDay: 2, endsDay: 6 },
      { id: 3, stationId: 2, tier: 'high', genre: 'drama', startedDay: 1, endsDay: 9 },
    );
    expect(incentive.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'sponsorIncentive');
    expect(built.params).toEqual({ amount: SPONSOR_INCENTIVE_AMOUNT, count: 2 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! + SPONSOR_INCENTIVE_AMOUNT);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]! + SPONSOR_INCENTIVE_AMOUNT);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });
});

describe('world events: batch 10 news topics', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('genreGlut')).toBe('market');
    expect(topicForKey('freshReboot')).toBe('production');
    expect(topicForKey('debtForgiveness')).toBe('finance');
    expect(topicForKey('badPressSympathy')).toBe('rivals');
    expect(topicForKey('adBoycottScandal')).toBe('market');
    expect(topicForKey('qualityPurge')).toBe('world');
    expect(topicForKey('spectrumTax')).toBe('finance');
    expect(topicForKey('sponsorIncentive')).toBe('production');
  });
});

describe('world events: batch 10 registry', () => {
  it('registers the batch 10 defs exactly once each', () => {
    const ids = WORLD_EVENT_DEFS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of [
      'genreGlut',
      'freshReboot',
      'debtForgiveness',
      'badPressSympathy',
      'adBoycottScandal',
      'qualityPurge',
      'spectrumTax',
      'sponsorIncentive',
    ]) {
      expect(ids.filter((entry) => entry === id)).toHaveLength(1);
    }
  });
});
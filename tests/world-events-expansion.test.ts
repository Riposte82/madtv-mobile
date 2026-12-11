import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  PRODUCTION_BLUNDER_COST,
  REGULATION_FINE,
  REGULATION_FINE_MIN_DAY,
  SPORTS_CRAZE_DELTA,
  STAR_DEPARTURE_POPULARITY,
  STAR_DEPARTURE_REPUTATION,
  STORM_COVERAGE_DELTA,
  TAX_REBATE_AMOUNT,
  TAX_REBATE_MIN_DAY,
  TECH_BREAKTHROUGH_COVERAGE,
  UNEXPECTED_HIT_GENRE_DELTA,
  UNEXPECTED_HIT_POPULARITY,
  WORLD_EVENT_DEFS,
  type WorldEventDef,
} from '../src/engine/worldEvents';

const probeEvent: GameEvent = { type: 'worldEvent', defId: 'probe', day: 1, params: {} };

function def(id: string): WorldEventDef {
  const found = WORLD_EVENT_DEFS.find((entry) => entry.id === id);
  expect(found, `def ${id} exists`).toBeDefined();
  return found!;
}

function broadcastProgrammeId(state: GameState): number {
  const programmeId = state.catalogue.find((entry) => entry.licenceType === 'free')!.id;
  state.catalogue[programmeId]!.broadcastCount = 1;
  return programmeId;
}

// Applies a def's built effects the same way rollWorldEvents does (minus the
// news emission, which is covered by the key/topic tests) and returns them.
function applyBuild(state: GameState, id: string) {
  const built = def(id).build(state);
  emitWithEffects(state, probeEvent, built.effects);
  return built;
}

describe('world events: expansion cash defs', () => {
  it('regulationFine charges every alive station and waits for REGULATION_FINE_MIN_DAY', () => {
    const fine = def('regulationFine');
    expect(fine.minDay).toBe(REGULATION_FINE_MIN_DAY);
    const state = createGame('we-regulation');
    state.stations[1]!.alive = false;
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'regulationFine');
    expect(built.params).toEqual({ amount: REGULATION_FINE });
    state.stations.forEach((station, index) => {
      expect(station.cash).toBe(cashBefore[index]! + (station.alive ? -REGULATION_FINE : 0));
    });
  });

  it('taxRebate pays every alive station and waits for TAX_REBATE_MIN_DAY', () => {
    const rebate = def('taxRebate');
    expect(rebate.minDay).toBe(TAX_REBATE_MIN_DAY);
    const state = createGame('we-rebate');
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'taxRebate');
    expect(built.params).toEqual({ amount: TAX_REBATE_AMOUNT });
    state.stations.forEach((station, index) => {
      if (station.alive) expect(station.cash).toBe(cashBefore[index]! + TAX_REBATE_AMOUNT);
    });
  });

  it('adjustCash lets a fine push a station into the red', () => {
    const state = createGame('we-cash-red');
    state.stations[0]!.cash = 500;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustCash', stationId: 0, delta: -REGULATION_FINE }]);
    expect(state.stations[0]!.cash).toBe(500 - REGULATION_FINE);
  });
});

describe('world events: expansion coverage defs', () => {
  it('techBreakthrough raises coverage of every alive station', () => {
    const state = createGame('we-breakthrough');
    state.stations[1]!.alive = false;
    const before = state.stations.map((station) => station.coverage);
    applyBuild(state, 'techBreakthrough');
    state.stations.forEach((station, index) => {
      const expected = station.alive ? before[index]! + TECH_BREAKTHROUGH_COVERAGE : before[index]!;
      expect(station.coverage).toBeCloseTo(expected);
    });
  });

  it('stormDamage hits exactly one picked station and names it in the news params', () => {
    const state = createGame('we-storm');
    const before = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'stormDamage');
    const hitId = Number(built.params.stationId);
    expect(built.params.station).toBe(state.stations[hitId]!.name);
    state.stations.forEach((station, index) => {
      const expected = index === hitId ? before[index]! + STORM_COVERAGE_DELTA : before[index]!;
      expect(station.coverage).toBeCloseTo(expected);
    });
  });

  it('adjustCoverage never drops below the survival floor', () => {
    const state = createGame('we-coverage-floor');
    state.stations[0]!.coverage = 0.3;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustCoverage', stationId: 0, delta: -0.2 }]);
    expect(state.stations[0]!.coverage).toBeCloseTo(0.25);
  });
});

describe('world events: expansion popularity defs', () => {
  it('unexpectedHit lifts the show and its genre', () => {
    const state = createGame('we-hit');
    const programmeId = broadcastProgrammeId(state);
    state.catalogue[programmeId]!.popularity = 50;
    const genre = state.catalogue[programmeId]!.genre;
    state.genrePopularity[genre] = 50;
    const built = applyBuild(state, 'unexpectedHit');
    expect(state.catalogue[programmeId]!.popularity).toBe(50 + UNEXPECTED_HIT_POPULARITY);
    expect(state.genrePopularity[genre]).toBe(50 + UNEXPECTED_HIT_GENRE_DELTA);
    expect(built.params).toEqual({
      programmeId,
      title: state.catalogue[programmeId]!.title,
      genre,
    });
  });

  it('unexpectedHit requires an aired programme', () => {
    const state = createGame('we-hit-condition');
    expect(def('unexpectedHit').condition?.(state)).toBe(false);
    broadcastProgrammeId(state);
    expect(def('unexpectedHit').condition?.(state)).toBe(true);
  });

  it('starDeparture sinks the show and only dents the holding station', () => {
    const state = createGame('we-departure');
    const programmeId = broadcastProgrammeId(state);
    state.catalogue[programmeId]!.popularity = 50;
    state.catalogue[programmeId]!.heldBy = null;
    let built = applyBuild(state, 'starDeparture');
    expect(state.catalogue[programmeId]!.popularity).toBe(50 + STAR_DEPARTURE_POPULARITY);
    const reputationBefore = state.stations.map((station) => station.reputation);
    expect(built.effects.some((effect) => effect.kind === 'adjustReputation')).toBe(false);

    state.catalogue[programmeId]!.heldBy = 0;
    state.stations[0]!.reputation = 60;
    built = applyBuild(state, 'starDeparture');
    expect(state.stations[0]!.reputation).toBe(60 + STAR_DEPARTURE_REPUTATION);
    expect(built.effects).toContainEqual({
      kind: 'adjustReputation',
      stationId: 0,
      delta: STAR_DEPARTURE_REPUTATION,
    });
  });

  it('sportsCraze boosts the sports genre and names it in the params', () => {
    const state = createGame('we-sports');
    state.genrePopularity.sports = 40;
    const built = applyBuild(state, 'sportsCraze');
    expect(state.genrePopularity.sports).toBe(40 + SPORTS_CRAZE_DELTA);
    expect(built.params).toEqual({ genre: 'sports' });
  });
});

describe('world events: expansion production def', () => {
  it('productionBlunder only fires while a production is running and bills its station', () => {
    const state = createGame('we-blunder');
    expect(def('productionBlunder').condition?.(state)).toBe(false);
    state.productions.push({
      id: state.nextProductionId,
      stationId: 0,
      tier: 'mid',
      genre: 'comedy',
      startedDay: state.day,
      endsDay: state.day + 5,
    });
    expect(def('productionBlunder').condition?.(state)).toBe(true);
    const cashBefore = state.stations[0]!.cash;
    const built = applyBuild(state, 'productionBlunder');
    expect(state.stations[0]!.cash).toBe(cashBefore - PRODUCTION_BLUNDER_COST);
    expect(built.params).toMatchObject({
      stationId: 0,
      station: state.stations[0]!.name,
      amount: PRODUCTION_BLUNDER_COST,
    });
  });
});

describe('world events: expansion metadata', () => {
  it('picks the same storm target for identical seeds', () => {
    const first = createGame('we-storm-same');
    const second = createGame('we-storm-same');
    const builtA = def('stormDamage').build(first);
    const builtB = def('stormDamage').build(second);
    expect(builtA.params).toEqual(builtB.params);
  });

  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('regulationFine')).toBe('finance');
    expect(topicForKey('taxRebate')).toBe('finance');
    expect(topicForKey('productionBlunder')).toBe('production');
    expect(topicForKey('techBreakthrough')).toBe('world');
    expect(topicForKey('stormDamage')).toBe('world');
    expect(topicForKey('unexpectedHit')).toBe('world');
    expect(topicForKey('starDeparture')).toBe('world');
    expect(topicForKey('sportsCraze')).toBe('world');
  });
});
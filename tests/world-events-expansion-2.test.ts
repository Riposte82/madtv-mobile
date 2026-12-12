import { describe, expect, it } from 'vitest';
import { GENRES } from '../src/engine/config';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState, Genre } from '../src/engine/types';
import {
  BACKLASH_REPUTATION,
  DISH_COVERAGE,
  ELECTION_DAYS,
  ELECTION_FACTOR,
  ELECTION_MIN_DAY,
  PIRACY_POPULARITY_DELTA,
  RERUN_COUNT,
  RERUN_FATIGUE_RELIEF,
  SUMMER_POPULARITY_DELTA,
  TASTE_DOWN_DELTA,
  TASTE_UP_DELTA,
  WRITERS_STRIKE_MIN_DAY,
  WRITERS_STRIKE_SETTLEMENT,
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
  const ids = state.catalogue.filter((entry) => entry.licenceType === 'free').map((entry) => entry.id);
  for (const id of ids) state.catalogue[id]!.broadcastCount = 1;
  return ids;
}

function applyBuild(state: GameState, id: string) {
  const built = def(id).build(state);
  emitWithEffects(state, probeEvent, built.effects);
  return built;
}

describe('world events: batch 2 finance def', () => {
  it('writersStrike bills each producing station once and waits for its min day', () => {
    const strike = def('writersStrike');
    expect(strike.minDay).toBe(WRITERS_STRIKE_MIN_DAY);
    const state = createGame('we2-strike');
    expect(strike.condition?.(state)).toBe(false);
    const pushProduction = (stationId: number) => {
      state.productions.push({
        id: state.nextProductionId,
        stationId,
        tier: 'mid',
        genre: 'comedy',
        startedDay: state.day,
        endsDay: state.day + 5,
      });
      state.nextProductionId += 1;
    };
    pushProduction(0);
    pushProduction(0);
    pushProduction(1);
    expect(strike.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'writersStrike');
    expect(built.params).toEqual({ amount: WRITERS_STRIKE_SETTLEMENT, count: 2 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! - WRITERS_STRIKE_SETTLEMENT);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]! - WRITERS_STRIKE_SETTLEMENT);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
  });
});

describe('world events: batch 2 market defs', () => {
  it('electionUncertainty dampens ad revenue for a limited run', () => {
    const election = def('electionUncertainty');
    expect(election.minDay).toBe(ELECTION_MIN_DAY);
    expect(election.durationDays).toBe(ELECTION_DAYS);
    const state = createGame('we2-election');
    const built = election.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: ELECTION_FACTOR });
    expect(built.params).toEqual({});
  });

  it('tasteShift lifts one genre and sinks another distinct one', () => {
    const state = createGame('we2-taste');
    for (const genre of GENRES) state.genrePopularity[genre] = 50;
    const built = applyBuild(state, 'tasteShift');
    const genreUp = built.params.genreUp as Genre;
    const genreDown = built.params.genreDown as Genre;
    expect(GENRES).toContain(genreUp);
    expect(GENRES).toContain(genreDown);
    expect(genreUp).not.toBe(genreDown);
    expect(state.genrePopularity[genreUp]).toBe(50 + TASTE_UP_DELTA);
    expect(state.genrePopularity[genreDown]).toBe(50 + TASTE_DOWN_DELTA);
  });

  it('tasteShift picks the same genre pair for identical seeds', () => {
    const first = createGame('we2-taste-same');
    const second = createGame('we2-taste-same');
    expect(def('tasteShift').build(first).params).toEqual(def('tasteShift').build(second).params);
  });
});

describe('world events: batch 2 popularity and fatigue defs', () => {
  it('piracyWave hits the most popular aired programme only', () => {
    const state = createGame('we2-piracy');
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) state.catalogue[id]!.popularity = 10;
    const star = ids[0]!;
    state.catalogue[star]!.popularity = 80;
    const built = applyBuild(state, 'piracyWave');
    expect(built.params).toEqual({
      programmeId: star,
      title: state.catalogue[star]!.title,
    });
    expect(state.catalogue[star]!.popularity).toBe(80 + PIRACY_POPULARITY_DELTA);
    for (const id of ids) {
      if (id !== star) expect(state.catalogue[id]!.popularity).toBe(10);
    }
  });

  it('piracyWave requires an aired programme', () => {
    const state = createGame('we2-piracy-condition');
    expect(def('piracyWave').condition?.(state)).toBe(false);
    broadcastFreeProgrammes(state);
    expect(def('piracyWave').condition?.(state)).toBe(true);
  });

  it('rerunMarathon relieves fatigue on up to RERUN_COUNT aired shows', () => {
    const state = createGame('we2-rerun');
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) state.catalogue[id]!.fatigue = 20;
    const built = applyBuild(state, 'rerunMarathon');
    expect(built.params.count).toBe(Math.min(RERUN_COUNT, ids.length));
    const relieved = ids.filter((id) => state.catalogue[id]!.fatigue === 20 - RERUN_FATIGUE_RELIEF);
    expect(relieved.length).toBe(built.params.count);
    for (const id of relieved) {
      expect(state.catalogue[id]!.fatigue).toBe(20 - RERUN_FATIGUE_RELIEF);
    }
  });

  it('rerunMarathon picks the same shows for identical seeds', () => {
    const first = createGame('we2-rerun-same');
    const second = createGame('we2-rerun-same');
    expect(def('rerunMarathon').build(first).params).toEqual(def('rerunMarathon').build(second).params);
  });

  it('summerSlump drops every aired programme and reports the count', () => {
    const state = createGame('we2-summer');
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) state.catalogue[id]!.popularity = 40;
    const built = applyBuild(state, 'summerSlump');
    expect(built.params).toEqual({ count: ids.length });
    for (const id of ids) {
      expect(state.catalogue[id]!.popularity).toBe(40 + SUMMER_POPULARITY_DELTA);
    }
  });
});

describe('world events: batch 2 station defs', () => {
  it('publicBacklash strikes the highest-reputation alive station', () => {
    const state = createGame('we2-backlash');
    state.stations[0]!.reputation = 40;
    state.stations[1]!.reputation = 70;
    state.stations[1]!.alive = false;
    state.stations[2]!.reputation = 55;
    const built = applyBuild(state, 'publicBacklash');
    expect(built.params).toMatchObject({
      stationId: 2,
      station: state.stations[2]!.name,
    });
    expect(state.stations[2]!.reputation).toBe(55 + BACKLASH_REPUTATION);
    expect(state.stations[1]!.reputation).toBe(70);
    expect(state.stations[0]!.reputation).toBe(40);
  });

  it('satelliteDishCraze lifts coverage of every alive station', () => {
    const state = createGame('we2-dish');
    state.stations[1]!.alive = false;
    const before = state.stations.map((station) => station.coverage);
    const built = applyBuild(state, 'satelliteDishCraze');
    expect(built.params).toEqual({});
    state.stations.forEach((station, index) => {
      const expected = station.alive ? before[index]! + DISH_COVERAGE : before[index]!;
      expect(station.coverage).toBeCloseTo(expected);
    });
  });
});

describe('world events: batch 2 metadata', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('writersStrike')).toBe('finance');
    expect(topicForKey('electionUncertainty')).toBe('market');
    expect(topicForKey('tasteShift')).toBe('market');
    expect(topicForKey('piracyWave')).toBe('world');
    expect(topicForKey('rerunMarathon')).toBe('world');
    expect(topicForKey('publicBacklash')).toBe('world');
    expect(topicForKey('satelliteDishCraze')).toBe('world');
    expect(topicForKey('summerSlump')).toBe('world');
  });
});
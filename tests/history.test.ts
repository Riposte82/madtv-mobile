import { describe, expect, it } from 'vitest';
import { DAYS_PER_YEAR } from '../src/engine/clock';
import { GENRES, START_YEAR } from '../src/engine/config';
import { advanceHistory, eraAdFactorFor, eraForYear, genreJitter, YEARLY_JITTER } from '../src/engine/history';
import { topicForKey } from '../src/engine/news';
import { decodeSave, encodeSave } from '../src/engine/serialize';
import { advance, createGame } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';

const DAY_OF_YEAR_2000 = (2000 - START_YEAR) * DAYS_PER_YEAR + 1; // 3286

function snapshotGenres(state: GameState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const genre of GENRES) out[genre] = state.genrePopularity[genre] ?? 0;
  return out;
}

describe('era definitions', () => {
  it('maps years to the right era at every boundary', () => {
    expect(eraForYear(1991).id).toBe('analog1990');
    expect(eraForYear(1999).id).toBe('analog1990');
    expect(eraForYear(2000).id).toBe('digital2000');
    expect(eraForYear(2009).id).toBe('digital2000');
    expect(eraForYear(2010).id).toBe('streaming2010');
    expect(eraForYear(2020).id).toBe('fragmented2020');
    expect(eraForYear(2030).id).toBe('speculative2030');
    expect(eraForYear(2045).id).toBe('speculative2030');
  });

  it('exposes the era ad factor for the current year', () => {
    const state = createGame('history-adfactor');
    expect(eraAdFactorFor(state)).toBe(1.0);
    state.day = DAY_OF_YEAR_2000;
    expect(eraAdFactorFor(state)).toBe(1.05);
    state.day = (2010 - START_YEAR) * DAYS_PER_YEAR + 1;
    expect(eraAdFactorFor(state)).toBe(0.95);
    state.day = (2020 - START_YEAR) * DAYS_PER_YEAR + 1;
    expect(eraAdFactorFor(state)).toBe(0.9);
    state.day = (2030 - START_YEAR) * DAYS_PER_YEAR + 1;
    expect(eraAdFactorFor(state)).toBe(0.95);
  });

  it('starts a new game in the 1990s analog era', () => {
    const state = createGame('history-init');
    expect(state.lastHistoryYear).toBe(START_YEAR);
    expect(state.currentEraId).toBe('analog1990');
  });
});

describe('yearly genre jitter', () => {
  it('stays within the jitter band and is deterministic per seed/year/genre', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      for (let year = 1992; year <= 2035; year += 1) {
        for (let index = 0; index < GENRES.length; index += 1) {
          const value = genreJitter(seed, year, index);
          expect(Math.abs(value)).toBeLessThanOrEqual(YEARLY_JITTER);
          expect(value).toBe(genreJitter(seed, year, index));
        }
      }
    }
  });
});

describe('advanceHistory', () => {
  it('applies the annual shift exactly once per year', () => {
    const state = createGame('history-yearly');
    state.day = DAYS_PER_YEAR + 1; // first day of 1992
    expect(state.lastHistoryYear).toBe(START_YEAR);
    const rngBefore = state.rng.state;
    const before = snapshotGenres(state);
    advanceHistory(state);
    expect(state.lastHistoryYear).toBe(1992);
    // The main RNG stream must stay untouched so offers/productions keep
    // their exact draw order (determinism across versions of the engine).
    expect(state.rng.state).toBe(rngBefore);
    for (const genre of GENRES) {
      const base = before[genre] ?? 50;
      const now = state.genrePopularity[genre] ?? 50;
      expect(Math.abs(now - base)).toBeLessThanOrEqual(YEARLY_JITTER + 1e-9);
    }
    const trends = state.news.filter((item) => item.key === 'yearTrends');
    expect(trends.length).toBe(1);
    expect(trends[0]?.params.year).toBe(1992);
    expect(typeof trends[0]?.params.topGenre).toBe('string');
    expect(typeof trends[0]?.params.bottomGenre).toBe('string');
    // Same year again is a no-op.
    const snapshot = snapshotGenres(state);
    advanceHistory(state);
    expect(snapshotGenres(state)).toEqual(snapshot);
    expect(state.news.filter((item) => item.key === 'yearTrends').length).toBe(1);
  });

  it('is deterministic for the same seed', () => {
    const build = () => {
      const state = createGame('history-determinism');
      state.day = DAYS_PER_YEAR + 1;
      advanceHistory(state);
      return state;
    };
    expect(snapshotGenres(build())).toEqual(snapshotGenres(build()));
  });

  it('only applies the latest year shift when a save jumps years (catch-up guard)', () => {
    const state = createGame('history-catchup');
    state.day = (2005 - START_YEAR) * DAYS_PER_YEAR + 1;
    state.lastHistoryYear = START_YEAR;
    advanceHistory(state);
    expect(state.lastHistoryYear).toBe(2005);
    expect(state.currentEraId).toBe('digital2000');
    // Exactly one yearTrends news item for 2005, not one per skipped year.
    expect(state.news.filter((item) => item.key === 'yearTrends').length).toBe(1);
  });

  it('fires era milestones: genre shifts, coverage bump and era news at the 2000 boundary', () => {
    const state = createGame('history-era');
    state.day = DAY_OF_YEAR_2000;
    state.lastHistoryYear = 1999;
    state.currentEraId = 'analog1990';
    const coverageBefore = state.stations.map((station) => station.coverage);
    const scifiBefore = state.genrePopularity.scifi ?? 50;
    advanceHistory(state);
    expect(state.currentEraId).toBe('digital2000');
    state.stations.forEach((station, index) => {
      expect(station.coverage).toBeCloseTo((coverageBefore[index] ?? 1) + 0.1, 10);
    });
    // scifi gained the era delta on top of the deterministic yearly jitter.
    const scifiIndex = GENRES.indexOf('scifi');
    const expected = scifiBefore + 6 + genreJitter(state.seed, 2000, scifiIndex);
    expect(state.genrePopularity.scifi ?? 50).toBeCloseTo(expected, 9);
    expect(state.news.some((item) => item.key === 'eraDigital' && item.params.year === 2000)).toBe(true);
    expect(state.news.some((item) => item.key === 'yearTrends')).toBe(true);
  });

  it('emits no era news while staying in the analog era', () => {
    const state = createGame('history-analog');
    state.day = DAYS_PER_YEAR + 1;
    advanceHistory(state);
    expect(state.currentEraId).toBe('analog1990');
    expect(state.news.some((item) => item.key.startsWith('era'))).toBe(false);
  });
});

describe('integration and persistence', () => {
  it('advancing across the 1991/1992 rollover applies the 1992 shift once', () => {
    const state = createGame('history-advance');
    // 366 full days of resolution land us on the first day of 1992; the shift
    // for 1992 fires while resolving day 366 itself.
    advance(state, 366 * 48);
    expect(state.day).toBe(367);
    expect(state.lastHistoryYear).toBe(1992);
    const trends = state.news.filter((item) => item.key === 'yearTrends' && item.params.year === 1992);
    expect(trends.length).toBe(1);
  });

  it('decodeSave backfills era state for legacy saves', () => {
    const doc = encodeSave(createGame('history-save'));
    delete doc.state.lastHistoryYear;
    delete doc.state.currentEraId;
    const state = decodeSave(doc);
    expect(state.lastHistoryYear).toBe(START_YEAR);
    expect(state.currentEraId).toBe('analog1990');
  });

  it('maps the new news keys to topics', () => {
    expect(topicForKey('yearTrends')).toBe('market');
    expect(topicForKey('eraDigital')).toBe('world');
    expect(topicForKey('eraStreaming')).toBe('world');
    expect(topicForKey('eraFragmented')).toBe('world');
    expect(topicForKey('eraSpeculative')).toBe('world');
  });
});
import { describe, expect, it } from 'vitest';
import { DAYS_PER_YEAR } from '../src/engine/clock';
import { GENRES, START_YEAR } from '../src/engine/config';
import { advanceHistory, eraAdFactorFor, eraForState } from '../src/engine/history';
import { decodeSave, encodeSave } from '../src/engine/serialize';
import { createGame } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';

const DAY_OF_YEAR = (year: number) => (year - START_YEAR) * DAYS_PER_YEAR + 1;

function snapshotGenres(state: GameState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const genre of GENRES) out[genre] = state.genrePopularity[genre] ?? 0;
  return out;
}

describe('classic mode (MASTER_SPEC §15)', () => {
  it('defaults to era progression and opts in per new game', () => {
    expect(createGame('classic-default').classic).toBe(false);
    const classic = createGame('classic-opt-in', true);
    expect(classic.classic).toBe(true);
    expect(classic.currentEraId).toBe('analog1990');
    expect(classic.lastHistoryYear).toBe(START_YEAR);
  });

  it('eraForState pins classic games to the analog era at any year', () => {
    const classic = createGame('classic-era', true);
    classic.day = DAY_OF_YEAR(2020);
    expect(eraForState(classic).id).toBe('analog1990');
    const regular = createGame('classic-era-regular');
    regular.day = DAY_OF_YEAR(2020);
    expect(eraForState(regular).id).toBe('fragmented2020');
  });

  it('classic games keep the analog ad factor even past 2000', () => {
    const classic = createGame('classic-adfactor', true);
    classic.day = DAY_OF_YEAR(2000);
    expect(eraAdFactorFor(classic)).toBe(1.0);
    classic.day = DAY_OF_YEAR(2030);
    expect(eraAdFactorFor(classic)).toBe(1.0);
    const regular = createGame('classic-adfactor-regular');
    regular.day = DAY_OF_YEAR(2000);
    expect(eraAdFactorFor(regular)).toBe(1.05);
  });

  it('advanceHistory changes nothing but the year marker in classic mode', () => {
    const state = createGame('classic-noop', true);
    state.day = DAY_OF_YEAR(1992);
    const rngBefore = state.rng.state;
    const genresBefore = snapshotGenres(state);
    const newsBefore = state.news.length;
    advanceHistory(state);
    expect(state.lastHistoryYear).toBe(1992);
    // The main RNG stream must stay untouched, and no genre jitter, era
    // milestone or news may leak into a classic game.
    expect(state.rng.state).toBe(rngBefore);
    expect(snapshotGenres(state)).toEqual(genresBefore);
    expect(state.news.length).toBe(newsBefore);
    expect(state.currentEraId).toBe('analog1990');
    // Re-running the same year stays a no-op.
    advanceHistory(state);
    expect(state.lastHistoryYear).toBe(1992);
  });

  it('classic games never fire era milestones or trends on a catch-up jump', () => {
    const state = createGame('classic-catchup', true);
    state.day = DAY_OF_YEAR(2035);
    advanceHistory(state);
    expect(state.lastHistoryYear).toBe(2035);
    expect(state.currentEraId).toBe('analog1990');
    expect(state.news.some((item) => item.key.startsWith('era'))).toBe(false);
    expect(state.news.some((item) => item.key === 'yearTrends')).toBe(false);
  });

  it('regular games still get trends and era news for contrast', () => {
    const state = createGame('classic-contrast');
    state.day = DAY_OF_YEAR(2000);
    state.lastHistoryYear = 1999;
    advanceHistory(state);
    expect(state.currentEraId).toBe('digital2000');
    expect(state.news.some((item) => item.key === 'yearTrends')).toBe(true);
    expect(state.news.some((item) => item.key === 'eraDigital')).toBe(true);
  });

  it('survives save round-trips and backfills the flag for legacy saves', () => {
    const classic = createGame('classic-save', true);
    expect(decodeSave(encodeSave(classic)).classic).toBe(true);

    const legacy = encodeSave(createGame('classic-legacy'));
    delete legacy.state.classic;
    expect(decodeSave(legacy).classic).toBe(false);
  });
});
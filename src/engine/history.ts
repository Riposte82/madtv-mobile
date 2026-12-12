// Historical progression (MASTER_SPEC §15): year-by-year genre/meta shifts as
// the TV market evolves from the analog 1990s through digital, streaming,
// fragmented and speculative eras. Fully derived from the in-game year, so the
// simulation stays deterministic and saves never need era timing bookkeeping
// beyond the last processed year.
import { yearForDay } from './clock';
import { GENRES, START_YEAR } from './config';
import { applyEffect } from './events';
import type { Effect, Genre, GameState } from './types';

export interface EraDef {
  id: string;
  fromYear: number;
  // Multiplies ad offer market factors while the era is current.
  adFactor: number;
  // One-time genre popularity shifts applied when the era begins.
  genreDeltas: Partial<Record<Genre, number>>;
  // Permanent coverage change applied to every alive station once.
  coverageDelta: number;
  // News key announcing the era; empty for the silent starting era.
  newsKey: string;
}

export const ERAS: readonly EraDef[] = [
  {
    id: 'analog1990',
    fromYear: 1991,
    adFactor: 1.0,
    genreDeltas: {},
    coverageDelta: 0,
    newsKey: '',
  },
  {
    id: 'digital2000',
    fromYear: 2000,
    adFactor: 1.05,
    genreDeltas: { scifi: 6, game: 4, soap: -4 },
    coverageDelta: 0.1,
    newsKey: 'eraDigital',
  },
  {
    id: 'streaming2010',
    fromYear: 2010,
    adFactor: 0.95,
    genreDeltas: { talk: 5, comedy: 3, drama: -3 },
    coverageDelta: 0.1,
    newsKey: 'eraStreaming',
  },
  {
    id: 'fragmented2020',
    fromYear: 2020,
    adFactor: 0.9,
    genreDeltas: { documentary: 4, horror: 3, kids: -3 },
    coverageDelta: 0.05,
    newsKey: 'eraFragmented',
  },
  {
    id: 'speculative2030',
    fromYear: 2030,
    adFactor: 0.95,
    genreDeltas: { scifi: 8, game: 5, music: -2 },
    coverageDelta: 0.05,
    newsKey: 'eraSpeculative',
  },
] as const;

export function eraForYear(year: number): EraDef {
  let current: EraDef = ERAS[0] as EraDef;
  for (const era of ERAS) {
    if (era.fromYear <= year) current = era;
  }
  return current;
}

// The era a game actually lives in: classic mode (MASTER_SPEC §15) permanently
// stays in the analog 1990s regardless of the in-game year.
export function eraForState(state: GameState): EraDef {
  if (state.classic) return eraForYear(START_YEAR);
  return eraForYear(yearForDay(state.day));
}

// Derived on demand from the current in-game year; no persistent modifier state.
export function eraAdFactorFor(state: GameState): number {
  return eraForState(state).adFactor;
}

// Gentle yearly genre jitter (MASTER_SPEC §15): small year-over-year swings so
// the genre landscape keeps moving without upending balance. Hashed from the
// game seed instead of drawing from state.rng so existing RNG streams (offers,
// productions, rival decisions) keep their exact draw order.
export const YEARLY_JITTER = 3;

export function genreJitter(seed: number, year: number, genreIndex: number): number {
  let h = seed ^ Math.imul(year, 0x9e3779b1);
  h = Math.imul(h ^ genreIndex, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  const unit = (h >>> 0) / 4294967296;
  const value = (unit * 2 - 1) * YEARLY_JITTER;
  return Math.round(value * 10) / 10;
}

// Applies the annual shift for the current year exactly once. If a save is
// loaded from a much earlier day, only the latest year's shift applies
// (catch-up guard), keeping the effect bounded.
export function advanceHistory(state: GameState): void {
  const year = yearForDay(state.day);
  if (year <= state.lastHistoryYear) return;
  state.lastHistoryYear = year;
  // Classic mode freezes market history: keep the year marker monotonic, but
  // apply no genre jitter, era milestones or news.
  if (state.classic) return;

  const effects: Effect[] = [];
  let topGenre: Genre = GENRES[0] ?? 'serie';
  let bottomGenre: Genre = GENRES[0] ?? 'serie';
  let topDelta = -Infinity;
  let bottomDelta = Infinity;
  for (let i = 0; i < GENRES.length; i += 1) {
    const genre = GENRES[i];
    if (!genre) continue;
    const delta = genreJitter(state.seed, year, i);
    effects.push({ kind: 'modifyGenrePopularity', genre, delta });
    if (delta > topDelta) {
      topDelta = delta;
      topGenre = genre;
    }
    if (delta < bottomDelta) {
      bottomDelta = delta;
      bottomGenre = genre;
    }
  }

  const era = eraForYear(year);
  if (state.currentEraId !== era.id) {
    state.currentEraId = era.id;
    for (const genre of GENRES) {
      const delta = era.genreDeltas[genre];
      if (delta !== undefined) {
        effects.push({ kind: 'modifyGenrePopularity', genre, delta });
      }
    }
    if (era.coverageDelta !== 0) {
      for (const station of state.stations) {
        if (station.alive) {
          effects.push({ kind: 'adjustCoverage', stationId: station.id, delta: era.coverageDelta });
        }
      }
    }
    if (era.newsKey !== '') {
      effects.push({ kind: 'emitNews', key: era.newsKey, params: { year, day: state.day } });
    }
  }

  effects.push({
    kind: 'emitNews',
    key: 'yearTrends',
    params: {
      year,
      day: state.day,
      topGenre,
      topDelta,
      bottomGenre,
      bottomDelta,
    },
  });

  for (const effect of effects) {
    applyEffect(state, effect);
  }
}
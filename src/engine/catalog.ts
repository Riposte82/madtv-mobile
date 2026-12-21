import { CATALOGUE_SIZE, COUNTRIES, GENRE_AFFINITY, GENRES, START_YEAR } from './config';
import {
  FIRST_NAMES_DE,
  TITLE_ADJECTIVES_DE,
  TITLE_ADJECTIVES_EN,
  TITLE_NOUNS_DE,
  TITLE_NOUNS_EN,
  TITLE_PLACES_DE,
  TITLE_SUFFIX_PATTERNS_DE,
} from './names';
import { gaussian, nextInt, nextRange, pick, seedRng } from './rng';
import type { AgeRating, Genre, LicenceScope, LicenceType, Programme, RngBox, SegmentId } from './types';

const GERMAN_MARKETS = new Set(['DE', 'AT', 'CH']);

const FILM_GENRES = new Set<Genre>(['action', 'drama', 'thriller', 'scifi', 'horror', 'comedy']);

export function isFeatureFilm(p: Programme): boolean {
  return FILM_GENRES.has(p.genre) && p.durationMin >= 90;
}

const GERMEN_NOUN_POOL = TITLE_NOUNS_DE;

interface GenreProfile {
  durationMin: number;
  ageRating: AgeRating;
  qualityBias: number;
}

const GENRE_PROFILE: Record<Genre, GenreProfile> = {
  serie: { durationMin: 45, ageRating: '12plus', qualityBias: 6 },
  comedy: { durationMin: 30, ageRating: '6plus', qualityBias: 2 },
  action: { durationMin: 45, ageRating: '12plus', qualityBias: 0 },
  drama: { durationMin: 45, ageRating: '12plus', qualityBias: 8 },
  thriller: { durationMin: 45, ageRating: '12plus', qualityBias: 1 },
  scifi: { durationMin: 45, ageRating: '12plus', qualityBias: -1 },
  horror: { durationMin: 45, ageRating: '16plus', qualityBias: -6 },
  documentary: { durationMin: 45, ageRating: 'all', qualityBias: 7 },
  news: { durationMin: 30, ageRating: 'all', qualityBias: 4 },
  sports: { durationMin: 90, ageRating: 'all', qualityBias: 0 },
  kids: { durationMin: 15, ageRating: 'all', qualityBias: -4 },
  cartoon: { durationMin: 15, ageRating: 'all', qualityBias: -5 },
  music: { durationMin: 30, ageRating: '6plus', qualityBias: -2 },
  talk: { durationMin: 60, ageRating: '6plus', qualityBias: -3 },
  game: { durationMin: 45, ageRating: '6plus', qualityBias: -2 },
  soap: { durationMin: 25, ageRating: '12plus', qualityBias: -7 },
  show: { durationMin: 60, ageRating: 'all', qualityBias: 1 },
};

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function pickTwoDistinct(box: RngBox, pool: readonly string[]): [string, string] {
  const first = pick(box, pool);
  let second = pick(box, pool);
  let guard = 0;
  while (second === first && guard < 12) {
    second = pick(box, pool);
    guard += 1;
  }
  return [first, second];
}

function buildTitle(box: RngBox, german: boolean): string {
  const adjectives = german ? TITLE_ADJECTIVES_DE : TITLE_ADJECTIVES_EN;
  const nouns = german ? GERMEN_NOUN_POOL : TITLE_NOUNS_EN;
  const [noun, noun2] = pickTwoDistinct(box, nouns);
  const pattern = pick(box, TITLE_SUFFIX_PATTERNS_DE);
  return pattern
    .replaceAll('{noun2}', noun2)
    .replaceAll('{noun}', noun)
    .replaceAll('{adj}', pick(box, adjectives))
    .replaceAll('{place}', pick(box, TITLE_PLACES_DE))
    .replaceAll('{name}', pick(box, FIRST_NAMES_DE));
}

function uniqueTitle(box: RngBox, used: Set<string>, german: boolean): string {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = buildTitle(box, german);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  for (let suffix = 2; suffix < 40; suffix += 1) {
    const candidate = `${buildTitle(box, german)} ${suffix}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = `Kanal-Titel ${used.size}`;
  used.add(fallback);
  return fallback;
}

function targetSegmentsFor(genre: Genre): SegmentId[] {
  const affinity = GENRE_AFFINITY[genre];
  const ranked = (Object.keys(affinity) as SegmentId[])
    .map((segment) => ({ segment, value: affinity[segment] ?? 0 }))
    .sort((a, b) => b.value - a.value);
  const strong = ranked.filter((entry) => entry.value >= 0.5).slice(0, 3);
  if (strong.length > 0) return strong.map((entry) => entry.segment);
  const best = ranked[0];
  return best ? [best.segment] : ['youngAdults'];
}

function licenceTerms(box: RngBox, quality: number, popularity: number): Pick<Programme, 'licenceType' | 'licenceCost' | 'perBroadcastCost' | 'licenceScope'> {
  const roll = nextInt(box, 100);
  const prestige = quality * 0.55 + popularity * 0.45;
  if (roll < 16) {
    return { licenceType: 'free', licenceCost: 0, perBroadcastCost: 0, licenceScope: 'once' };
  }
  if (roll < 72) {
    const open = nextInt(box, 100) < 12;
    const base = 800 + prestige * 46;
    const scope: LicenceScope = open ? 'open' : 'year';
    const scopeMultiplier = open ? 2.4 : 1;
    return {
      licenceType: 'flat',
      licenceCost: clampInt(base * scopeMultiplier, 200, 60_000),
      perBroadcastCost: 0,
      licenceScope: scope,
    };
  }
  return {
    licenceType: 'perBroadcast',
    licenceCost: 0,
    perBroadcastCost: clampInt(20 + prestige * 3.4, 10, 2_400),
    licenceScope: 'once',
  };
}

export function generateProgramme(box: RngBox, id: number, currentYear: number, used: Set<string>): Programme {
  const genre = pick(box, GENRES);
  const profile = GENRE_PROFILE[genre];
  const country = pick(box, COUNTRIES);
  const german = GERMAN_MARKETS.has(country);
  const quality = clampInt(gaussian(box, 52 + profile.qualityBias, 16), 5, 98);
  const popularity = clampInt(gaussian(box, 48, 24), 0, 100);
  const durationMin = Math.max(10, profile.durationMin + nextRange(box, -5, 5));
  const terms = licenceTerms(box, quality, popularity);
  // Give part of the rights market a feature-length cut. Keep the RNG
  // sequence and all already saved runtimes unchanged.
  const film = terms.licenceType === 'flat' && FILM_GENRES.has(genre) && id % 3 === 0;
  const productionYear = clampInt(currentYear - nextRange(box, 0, 14), 1950, currentYear);
  return {
    id,
    title: uniqueTitle(box, used, german),
    genre,
    productionYear,
    country,
    quality,
    popularity,
    targetSegments: targetSegmentsFor(genre),
    ageRating: profile.ageRating,
    durationMin: film ? (id % 2 ? 90 : 120) : durationMin,
    licenceType: terms.licenceType as LicenceType,
    licenceCost: terms.licenceCost,
    perBroadcastCost: terms.perBroadcastCost,
    licenceScope: terms.licenceScope,
    licenceExpiryDay: null,
    broadcastCount: 0,
    fatigue: 0,
    heldBy: null,
  };
}

// Sequels (MASTER_SPEC §11) number off the parent title: "Titel 2", "Titel 3", …
// A parent that is itself a numbered sequel continues the chain ("Kette 2" ->
// "Kette 3") instead of stacking suffixes.
function sequelTitle(baseTitle: string, used: Set<string>): string | null {
  const numbered = /^(.+?) (\d+)$/.exec(baseTitle);
  const stem = numbered?.[1] ?? baseTitle;
  const start = numbered ? Number(numbered[2]) + 1 : 2;
  for (let suffix = start; suffix < 100; suffix += 1) {
    const candidate = `${stem} ${suffix}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return null;
}

// In-house productions (MASTER_SPEC §11): the studio controls genre and budget,
// so the outcome is driven by the tier's quality/popularity distribution plus the
// genre's structural bias — no market licence roll. When baseTitle is set the job
// is a sequel of a hit title and takes the next free numbered suffix of it.
export function produceProgramme(
  box: RngBox,
  genre: Genre,
  id: number,
  currentYear: number,
  used: Set<string>,
  heldBy: number,
  qualityMean: number,
  qualitySigma: number,
  popularityMean: number,
  baseTitle: string | null = null,
): Programme {
  const profile = GENRE_PROFILE[genre];
  const quality = clampInt(gaussian(box, qualityMean + profile.qualityBias, qualitySigma), 5, 98);
  const popularity = clampInt(gaussian(box, popularityMean, 18), 0, 100);
  const durationMin = Math.max(10, profile.durationMin + nextRange(box, -5, 5));
  const sequel = baseTitle !== null ? sequelTitle(baseTitle, used) : null;
  return {
    id,
    title: sequel ?? uniqueTitle(box, used, true),
    genre,
    productionYear: currentYear,
    country: 'DE',
    quality,
    popularity,
    targetSegments: targetSegmentsFor(genre),
    ageRating: profile.ageRating,
    durationMin,
    licenceType: 'flat',
    licenceCost: 0,
    perBroadcastCost: 0,
    licenceScope: 'open',
    licenceExpiryDay: null,
    broadcastCount: 0,
    fatigue: 0,
    heldBy,
    inHouse: true,
  };
}

export function generateCatalogue(box: RngBox, count: number, currentYear: number = START_YEAR): Programme[] {
  const used = new Set<string>();
  const catalogue: Programme[] = [];
  for (let id = 0; id < count; id += 1) {
    catalogue.push(generateProgramme(box, id, currentYear, used));
  }
  return catalogue;
}

export function createCatalogue(seed: number, count: number = CATALOGUE_SIZE): { catalogue: Programme[]; rng: RngBox } {
  const rng = seedRng((seed ^ 0x9e3779b9) >>> 0);
  return { catalogue: generateCatalogue(rng, count), rng };
}
import type { DaypartDef, DaypartId, Genre, ProductionTier, SegmentDef, SegmentId } from './types';

export const SAVE_VERSION = 1;
export const START_YEAR = 1991;
export const CATALOGUE_SIZE = 1100;
export const CELLS_PER_DAY = 48;
export const CELL_MINUTES = 30;
export const REQUIRED_CELLS_PER_DAY = 14;
export const DEAD_AIR_PENALTY_PER_CELL = 40;

export const START_CASH = 250_000;
export const START_DAY = 1;
export const BANKRUPTCY_GRACE_DAYS = 2;
export const LOAN_MIN = 50_000;
export const LOAN_MAX = 500_000;
export const LOAN_ANNUAL_RATE = 0.14;
export const LOAN_WEEKS = 26;
export const LOAN_FEE_RATE = 0.02;

export const AD_BASE_CPM = 6.5;
export const AD_PRIMETIME_MULTIPLIER = 1.8;
export const AD_DAYPART_MULTIPLIERS: Record<DaypartId, number> = {
  morning: 0.8,
  daytime: 0.9,
  primetime: 1.0,
  lateNight: 0.55,
};

export const REPUTATION_GAIN_PER_GOOD_SLOT = 0.4;
export const REPUTATION_LOSS_PER_DEAD_CELL = 0.15;
export const REPUTATION_MAX = 100;

export const STAFF_COST_PER_CELL = 12;
// 300: at 900/day the transmitter alone cost rivals ~360k over 400 days while
// the whole contract pie averages ~175k per station, so no rival could ever
// cover fixed costs from contracts. 300 keeps idle bankruptcy inside the
// year-one test window (~day 292) while making rivals solvent on contract
// income. See tests/balance/balance.test.ts rival-viability targets.
export const TRANSMITTER_COST_PER_DAY = 300;
// Broadcasting expansion (MASTER_SPEC §14): transmitter upgrades buy reach now
// at escalating price and a permanent operating-cost premium, the classic
// "expensive today, bigger tomorrow" lever next to building channels.
export const TRANSMITTER_UPGRADE_BASE_COST = 120_000;
export const TRANSMITTER_UPGRADE_COST_FACTOR = 1.8;
export const COVERAGE_PER_TOWER_LEVEL = 0.22;
export const TRANSMITTER_COST_PER_LEVEL = 120;
export const MAX_TOWER_LEVEL = 4;
export const BUILDING_UPGRADE_BASE_COST = 180_000;
export const COVERAGE_PER_CHANNEL = 0.18;
export const MAX_CHANNELS = 3;
// Satellite uplink (MASTER_SPEC §14): one large upfront outlay for a big
// national reach jump plus a permanent operating cost — the strategic
// "go nationwide" expansion next to incremental channels and mast levels.
export const SATELLITE_COST = 500_000;
export const SATELLITE_DAILY_COST = 350;
export const SATELLITE_COVERAGE = 0.75;

// Station takeover (MASTER_SPEC §14 multi-station lever): a rival can be bought
// outright at a premium on its valuation; it keeps its own cash, contracts and
// schedule and pays its own costs from then on.
export const TAKEOVER_PREMIUM_FACTOR = 1.25;
export const MAX_PLAYER_STATIONS = 2;

// In-house productions (MASTER_SPEC §11 vertical slice): each tier fixes the
// price, build time and the quality/popularity distribution of the result.
export interface ProductionTierConfig {
  cost: number;
  days: number;
  qualityMean: number;
  qualitySigma: number;
  popularityMean: number;
}

export const PRODUCTION_TIERS: Record<ProductionTier, ProductionTierConfig> = {
  low: { cost: 60_000, days: 6, qualityMean: 48, qualitySigma: 14, popularityMean: 45 },
  mid: { cost: 150_000, days: 12, qualityMean: 62, qualitySigma: 14, popularityMean: 55 },
  high: { cost: 320_000, days: 20, qualityMean: 74, qualitySigma: 13, popularityMean: 62 },
};

export const PRODUCTION_TIER_IDS: readonly ProductionTier[] = ['low', 'mid', 'high'];

// Production depth (MASTER_SPEC §11): marketing pushes boost the popularity of
// an in-house title for cash; a hit (quality >= PRODUCTION_HIT_QUALITY) unlocks
// a discounted sequel that reuses the parent's audience and studio setup.
export const MARKETING_PUSH_COST = 25_000;
export const MARKETING_PUSH_POPULARITY_DELTA = 8;
export const SEQUEL_COST = 100_000;
export const SEQUEL_QUALITY_BONUS = 6;

export const CONTRACT_OFFER_MIN_DAY = 3;
export const CONTRACT_OFFER_INTERVAL_DAYS = 4;
// 4 slots: rival diagnostics showed pool-thin days (fewer offers than the
// SIGN_POOL_BUFFER requires) blocked rival signing on ~35% of days at 3 slots.
export const CONTRACT_VISIBLE_SLOTS = 4;

export const GENRES: readonly Genre[] = [
  'serie',
  'comedy',
  'action',
  'drama',
  'thriller',
  'scifi',
  'horror',
  'documentary',
  'news',
  'sports',
  'kids',
  'cartoon',
  'music',
  'talk',
  'game',
  'soap',
  'show',
] as const;

export const SEGMENTS: readonly SegmentDef[] = [
  { id: 'children', labelDe: 'Kinder', weight: 0.14 },
  { id: 'teens', labelDe: 'Juendliche', weight: 0.13 },
  { id: 'youngAdults', labelDe: 'Young Adults', weight: 0.17 },
  { id: 'families', labelDe: 'Familien', weight: 0.16 },
  { id: 'workers', labelDe: 'Berufstaetige', weight: 0.15 },
  { id: 'seniors', labelDe: 'Senioren', weight: 0.12 },
  { id: 'sportsFans', labelDe: 'Sportfans', weight: 0.07 },
  { id: 'cultureFans', labelDe: 'Kulturfans', weight: 0.06 },
] as const;

export const SEGMENT_IDS: readonly SegmentId[] = SEGMENTS.map((s) => s.id);

export const TOTAL_POPULATION = 1_400_000;

export const DAYPARTS: readonly DaypartDef[] = [
  { id: 'morning', labelDe: 'Vormittag', firstCell: 14, cellCount: 8, audienceFactor: 0.7 },
  { id: 'daytime', labelDe: 'Tagueber', firstCell: 22, cellCount: 10, audienceFactor: 0.8 },
  { id: 'primetime', labelDe: 'Prime Time', firstCell: 32, cellCount: 10, audienceFactor: 1.25 },
  { id: 'lateNight', labelDe: ' Spaetabend', firstCell: 42, cellCount: 6, audienceFactor: 0.5 },
] as const;

export const DAYPART_BY_CELL: DaypartId[] = (() => {
  const map: DaypartId[] = new Array<DaypartId>(CELLS_PER_DAY).fill('lateNight');
  for (const part of DAYPARTS) {
    for (let i = 0; i < part.cellCount; i += 1) {
      const cell = part.firstCell + i;
      if (cell < CELLS_PER_DAY) map[cell] = part.id;
    }
  }
  for (let cell = 0; cell < 14; cell += 1) map[cell] = 'lateNight';
  return map;
})();

const BASE_AFFINITY = 0.3;

const AFFINITY_BOOSTS: Record<Genre, Partial<Record<SegmentId, number>>> = {
  serie: { youngAdults: 0.5, families: 0.35, cultureFans: 0.3 },
  comedy: { teens: 0.45, youngAdults: 0.4, families: 0.35 },
  action: { teens: 0.5, youngAdults: 0.45, workers: 0.3 },
  drama: { youngAdults: 0.35, cultureFans: 0.55, seniors: 0.25 },
  thriller: { youngAdults: 0.45, workers: 0.35, cultureFans: 0.2 },
  scifi: { teens: 0.4, youngAdults: 0.45, cultureFans: 0.3 },
  horror: { teens: 0.55, youngAdults: 0.35 },
  documentary: { seniors: 0.5, workers: 0.35, cultureFans: 0.5 },
  news: { workers: 0.5, seniors: 0.45, families: 0.2 },
  sports: { sportsFans: 0.95, workers: 0.3, youngAdults: 0.25 },
  kids: { children: 0.95, families: 0.4 },
  cartoon: { children: 0.9, families: 0.3, teens: 0.15 },
  music: { teens: 0.5, youngAdults: 0.4 },
  talk: { workers: 0.35, seniors: 0.35, cultureFans: 0.3 },
  game: { children: 0.4, teens: 0.6, youngAdults: 0.3 },
  soap: { families: 0.55, seniors: 0.45, workers: 0.3 },
  show: { families: 0.45, seniors: 0.35, youngAdults: 0.25 },
};

export const GENRE_AFFINITY: Record<Genre, Record<SegmentId, number>> = (() => {
  const table = {} as Record<Genre, Record<SegmentId, number>>;
  for (const genre of GENRES) {
    const row = {} as Record<SegmentId, number>;
    for (const segment of SEGMENT_IDS) {
      row[segment] = BASE_AFFINITY + (AFFINITY_BOOSTS[genre][segment] ?? 0);
    }
    table[genre] = row;
  }
  return table;
})();

export const AD_CATEGORIES: readonly { name: string; genre: Genre | null }[] = [
  { name: 'Snacks', genre: 'comedy' },
  { name: 'Automobil', genre: 'action' },
  { name: 'Bank', genre: 'news' },
  { name: 'Toys', genre: 'kids' },
  { name: 'Telecom', genre: 'scifi' },
  { name: 'Mode', genre: 'show' },
  { name: 'Sportwear', genre: 'sports' },
  { name: 'Reisen', genre: 'documentary' },
] as const;

export const COUNTRIES = ['DE', 'AT', 'CH', 'US', 'GB', 'FR', 'IT', 'ES', 'SE', 'NL'] as const;

export const RIVAL_STYLES = ['aggressor', 'specialist', 'builder'] as const;
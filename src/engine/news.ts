import type { NewsTopic } from './types';

// Single source of truth for news topics: news emission, save backfill and
// tests all resolve a key through this map, so a key never gets two topics.
// Unknown keys (e.g. future or legacy) fall back to 'world'.
const NEWS_TOPIC_BY_KEY: Record<string, NewsTopic> = {
  contractFulfilled: 'contracts',
  contractFailed: 'contracts',
  contractDeadline: 'contracts',
  licenceExpired: 'market',
  genreBoom: 'market',
  genreBust: 'market',
  yearTrends: 'market',
  adBoom: 'market',
  adSlump: 'market',
  recession: 'market',
  techGlitch: 'world',
  starScandal: 'world',
  awardNight: 'world',
  techBreakthrough: 'world',
  stormDamage: 'world',
  unexpectedHit: 'world',
  starDeparture: 'world',
  sportsCraze: 'world',
  regulationFine: 'finance',
  taxRebate: 'finance',
  productionBlunder: 'production',
  marketingPush: 'production',
  productionFlop: 'production',
  stationBankrupt: 'rivals',
  rivalLicence: 'rivals',
  rivalContract: 'rivals',
  rivalChannel: 'rivals',
  rivalTower: 'rivals',
  rivalSatellite: 'rivals',
  rivalLoan: 'finance',
  productionResult: 'production',
  eraDigital: 'world',
  eraStreaming: 'world',
  eraFragmented: 'world',
  eraSpeculative: 'world',
  writersStrike: 'finance',
  electionUncertainty: 'market',
  tasteShift: 'market',
  piracyWave: 'world',
  rerunMarathon: 'world',
  publicBacklash: 'world',
  satelliteDishCraze: 'world',
  summerSlump: 'world',
};

export function topicForKey(key: string): NewsTopic {
  return NEWS_TOPIC_BY_KEY[key] ?? 'world';
}
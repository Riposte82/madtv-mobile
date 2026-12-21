import { AD_BASE_CPM, AD_CATEGORIES, AD_DAYPART_MULTIPLIERS, CONTRACT_OFFER_INTERVAL_DAYS, CONTRACT_VISIBLE_SLOTS, GENRE_AFFINITY, SEGMENTS } from './config';
import { nextFloat, nextInt, nextRange, pick } from './rng';
import { ADVERTISER_NAMES } from './names';
import { eraAdFactorFor } from './history';
import type { AudienceSegmentResult, Contract, GameState, Genre, SegmentId } from './types';
import { adFactorFor } from './worldEvents';

// Offers must be signed within OFFER_VALID_DAYS; signed contracts are fulfilled within FULFIL_DAYS.
export const OFFER_VALID_DAYS = 5;
export const FULFIL_DAYS = 21;

const REF_VIEWERS_BASE = 80_000;
const REF_VIEWERS_PER_REPUTATION = 1_200;
const LUMP_SUM_BONUS = 1.15;

function nextContractId(state: GameState): number {
  let maxId = 0;
  for (const contract of state.contracts) maxId = Math.max(maxId, contract.id);
  for (const offer of state.offers) maxId = Math.max(maxId, offer.id);
  return maxId + 1;
}

function referenceViewers(state: GameState): number {
  const player = state.stations.find((station) => station.isPlayer);
  const reputation = player?.reputation ?? 50;
  return REF_VIEWERS_BASE + reputation * REF_VIEWERS_PER_REPUTATION;
}

function segmentsForGenre(genre: Genre | null, box: Parameters<typeof pick>[0]): SegmentId[] {
  if (!genre) {
    const first = pick(box, SEGMENTS).id;
    let second = pick(box, SEGMENTS).id;
    let guard = 0;
    while (second === first && guard < 8) {
      second = pick(box, SEGMENTS).id;
      guard += 1;
    }
    return [first, second];
  }
  const affinity = GENRE_AFFINITY[genre];
  const ranked = SEGMENTS
    .map((segment) => ({ id: segment.id, value: affinity[segment.id] ?? 0 }))
    .sort((a, b) => b.value - a.value);
  return [ranked[0]!.id, ranked[1]!.id];
}

// A local launch campaign gives every station director a first paying brief
// before the rotating national market opens. It consumes no random draws.
export function launchOffer(): Contract {
  return {
    id: 1, advertiser: 'Kiosk Komet', category: 'Einzelhandel', genre: null,
    segments: ['families', 'youngAdults'], minSegmentViewers: 10_000,
    requiredBroadcasts: 4, broadcastsDone: 0, paymentKind: 'perBroadcast',
    amount: 950, penalty: 1_900, signedDay: 0, deadlineDay: 3, stationId: null,
  };
}

export function generateOffer(state: GameState): Contract {
  const box = state.rng;
  const category = pick(box, AD_CATEGORIES);
  const genre: Genre | null = nextInt(box, 100) < 20 ? null : category.genre;
  const segments = segmentsForGenre(genre, box);
  const ref = referenceViewers(state);
  // Difficulty band 0.22-0.44 of reference viewers (was 0.30-0.60): measured
  // rival best-block ratios cap at ~1.1-1.4 under the old band, which starved
  // rivals of signable offers. The narrower band scales ratios up ~36% so a
  // minimal-fill schedule clears the 1.05 rival signing margin with drift
  // headroom; the player's 1.35 margin still filters for deliverable offers.
  const minSegmentViewers = Math.round(ref * (0.22 + 0.22 * nextFloat(box)));
  const requiredBroadcasts = nextRange(box, 4, 12);
  const lumpSum = nextInt(box, 100) < 30;
  const perBroadcastValue = (ref / 1000) * AD_BASE_CPM * AD_DAYPART_MULTIPLIERS.daytime;
  // Active world events (ad boom/slump/recession) scale what advertisers pay;
  // the penalty derives from amount below and scales with it automatically.
  // The current historical era (MASTER_SPEC §15) shifts the market level.
  const marketFactor = adFactorFor(state) * eraAdFactorFor(state);
  const amount = Math.round(
    (lumpSum ? perBroadcastValue * requiredBroadcasts * LUMP_SUM_BONUS : perBroadcastValue) * marketFactor,
  );
  const day = state.day;
  return {
    id: nextContractId(state),
    advertiser: pick(box, ADVERTISER_NAMES),
    category: category.name,
    genre,
    segments,
    minSegmentViewers,
    requiredBroadcasts,
    broadcastsDone: 0,
    paymentKind: lumpSum ? 'lumpSum' : 'perBroadcast',
    amount,
    deadlineDay: day + OFFER_VALID_DAYS,
    // Penalty is half the contract's total value: for lumpSum the amount is
    // already the total, so multiplying by requiredBroadcasts again would
    // scale the penalty with the broadcast count and make failures catastrophic.
    penalty: Math.round((lumpSum ? amount : amount * requiredBroadcasts) * 0.5),
    signedDay: 0,
    stationId: null,
  };
}

// Removes stale offers and tops the market back up; called at day resolution.
export function refreshOffers(state: GameState): void {
  state.offers = state.offers.filter((offer) => offer.deadlineDay > state.day);
  if (state.day < state.nextContractDay) return;
  state.nextContractDay = state.day + CONTRACT_OFFER_INTERVAL_DAYS;
  let attempts = 0;
  while (state.offers.length < CONTRACT_VISIBLE_SLOTS && attempts < CONTRACT_VISIBLE_SLOTS * 2) {
    state.offers.push(generateOffer(state));
    attempts += 1;
  }
}

export function signContractOffer(state: GameState, stationId: number, offerId: number): Contract | null {
  const index = state.offers.findIndex((offer) => offer.id === offerId);
  if (index < 0) return null;
  const offer = state.offers[index]!;
  if (offer.deadlineDay < state.day) return null;
  state.offers.splice(index, 1);
  const contract: Contract = {
    ...offer,
    signedDay: state.day,
    deadlineDay: state.day + FULFIL_DAYS,
    stationId,
  };
  state.contracts.push(contract);
  return contract;
}

export function contractQualifies(contract: Contract, audience: readonly AudienceSegmentResult[]): boolean {
  let segmentViewers = 0;
  for (const result of audience) {
    if (contract.segments.includes(result.segment)) segmentViewers += result.viewers;
  }
  return segmentViewers >= contract.minSegmentViewers;
}

export function activeContractsFor(state: GameState, stationId: number): Contract[] {
  return state.contracts.filter((contract) => contract.stationId === stationId);
}
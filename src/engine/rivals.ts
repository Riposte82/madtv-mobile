import { signContractOffer } from './ads';
import { freshnessFor, forecast } from './audience';
import {
  BUILDING_UPGRADE_BASE_COST,
  COVERAGE_PER_CHANNEL,
  COVERAGE_PER_TOWER_LEVEL,
  DAYPARTS,
  GENRES,
  LOAN_MIN,
  MARKETING_PUSH_COST,
  MAX_CHANNELS,
  MAX_TOWER_LEVEL,
  PRODUCTION_TIER_IDS,
  PRODUCTION_TIERS,
  SATELLITE_COST,
  SATELLITE_COVERAGE,
  SEQUEL_COST,
  START_DAY,
} from './config';
import { announce, PRODUCTION_HIT_QUALITY } from './events';
import { loanCapacity, takeLoan, transmissionUpgradeCostFor } from './finance';
import { acquireLicence, canBroadcastLicence, isMarketOffer } from './licensing';
import { marketingPush, startProduction, startSequel } from './production';
import {
  blocksInSchedule,
  canPlaceAt,
  cellsForDuration,
  clearRange,
  placeProgramme,
  requiredCellsMet,
  resizeSchedule,
} from './schedule';
import type {
  Contract,
  DaypartDef,
  GameState,
  Genre,
  Programme,
  ProductionTier,
  RivalStyle,
  Station,
} from './types';

const MAX_FILL_ATTEMPTS = 24;
// Licence overspend was the main bleed: cash dipped below the loan trigger
// every cycle, rivals borrowed repeatedly until valuation capacity ran out
// and the debt spiral killed them. One calm buy per turn plus an ownership
// cap keeps the "aggressor buys aggressively" flavour without the spiral.
const MAX_LICENSE_BUY_PER_TURN = 1;
const MAX_LICENSES_OWNED = 6;
const MAX_ACTIVE_CONTRACTS = 3;
const SPECIALIST_RESERVE = 1.5;
const AGGRESSOR_RESERVE = 1.2;
const BUILDER_RESERVE = 2.0;

// Working buffers kept after every purchase so rivals never drain themselves.
const CASH_FLOOR: Record<RivalStyle, number> = {
  aggressor: 70_000,
  specialist: 60_000,
  builder: 50_000,
};
const SIGN_CASH_GATE = 20_000;
// The forecast is deterministic (same code path as real broadcasts), so the
// margin only has to absorb fatigue drift over the fulfilment window; the
// 12-day schedule rotation bounds that drift, making a thin buffer safe. The
// player's 1.35 bar is unreachable for minimal-fill rival schedules (measured
// best ratios ~1.2-1.4), which starved rivals of all contract income.
const SIGN_MARGIN = 1.05;
// Rivals never consume the last visible offer, so the player always has a
// signable contract in the pool (see tests/sim.test.ts offer-market test).
const SIGN_POOL_BUFFER = 2;
// Static schedules fatigue titles to the 0.35 floor within ~2-3 weeks, which
// collapses contract forecasts mid-fulfilment; rivals therefore rotate their
// schedule every N days and refill with the most rested titles, keeping
// blocks that active contracts still need in place.
const SCHEDULE_ROTATION_DAYS = 12;
const LOAN_CASH_TRIGGER = 40_000;
const LOAN_TARGET = 120_000;
// In-house productions (MASTER_SPEC §11/§12): rivals invest spare cash into
// original titles on a fixed cycle. The cycle gate, style reserve factor and
// cash floor keep production a deliberate long-term bet; spending every spare
// euro on studios would slide rivals into the loan spiral the balance harness
// (tests/balance) forbids.
const PRODUCTION_CYCLE_DAYS = 21;
// Production depth for rivals (MASTER_SPEC §11): sequels and marketing pushes
// are slower, sparser bets than fresh productions. Both spend only clearly
// spare cash — same style reserve factor and working floor as rivalProduces —
// so depth spending can never feed the loan spiral the balance harness
// (tests/balance) forbids.
const SEQUEL_CYCLE_DAYS = 30;
const MARKETING_CYCLE_DAYS = 14;
// News thresholds for rival activity: only consequential moves reach the feed,
// so routine top-ups stay quiet (BINARY_FINDINGS: curated topics, not spam).
const RIVAL_NEWS_LICENCE_COST = 80_000;
const RIVAL_NEWS_CONTRACT_VALUE = 100_000;

// Fill high-audience dayparts first; late night is only a fallback to reach
// the minimum airtime requirement.
const FILL_ZONE_ORDER = ['primetime', 'daytime', 'morning', 'lateNight'] as const;
const FILL_ZONES: readonly DaypartDef[] = FILL_ZONE_ORDER.map(
  (id) => DAYPARTS.find((def) => def.id === id),
).filter((def): def is DaypartDef => def !== undefined);

function prestigeOf(programme: Programme): number {
  return programme.quality * 0.55 + programme.popularity * 0.45;
}

// Specialist rivals anchor on a fixed niche genre derived from their station id,
// so behaviour is deterministic without spending RNG.
function nicheGenreFor(station: Station): Genre | null {
  if (station.style !== 'specialist') return null;
  return GENRES[(station.id * 5 + 3) % GENRES.length] ?? null;
}

function desiredBy(station: Station, programme: Programme): boolean {
  const niche = nicheGenreFor(station);
  if (niche && programme.genre !== niche) return false;
  const prestige = prestigeOf(programme);
  switch (station.style) {
    case 'aggressor':
      return prestige >= 55;
    case 'specialist':
      return prestige >= 40;
    case 'builder':
      return prestige >= 35;
    default:
      return false;
  }
}

function reserveFactorFor(station: Station): number {
  switch (station.style) {
    case 'aggressor':
      return AGGRESSOR_RESERVE;
    case 'specialist':
      return SPECIALIST_RESERVE;
    default:
      return BUILDER_RESERVE;
  }
}

function cashFloorFor(station: Station): number {
  switch (station.style) {
    case 'aggressor':
      return CASH_FLOOR.aggressor;
    case 'specialist':
      return CASH_FLOOR.specialist;
    default:
      return CASH_FLOOR.builder;
  }
}

// Non-expiring scopes first, then the highest-prestige titles.
function scopeRank(programme: Programme): number {
  switch (programme.licenceScope) {
    case 'open':
      return 0;
    case 'once':
      return 1;
    case 'year':
      return 2;
    default:
      return 3;
  }
}

function candidateProgrammes(state: GameState, station: Station): Programme[] {
  // Rivals only air free titles and flat licences they own: no per-broadcast fees.
  const candidates: Programme[] = [];
  for (const programme of state.catalogue) {
    if (programme.heldBy !== null && programme.heldBy !== station.id) continue;
    if (programme.licenceType === 'perBroadcast') continue;
    if (!canBroadcastLicence(state, station.id, programme)) continue;
    candidates.push(programme);
  }
  candidates.sort((a, b) => a.id - b.id);
  return candidates;
}

function rivalBuysLicences(state: GameState, station: Station): void {
  const reserve = reserveFactorFor(station);
  const floor = cashFloorFor(station);
  const owned = state.catalogue.filter((programme) => programme.heldBy === station.id).length;
  if (owned >= MAX_LICENSES_OWNED) return;
  const desired = state.catalogue.filter(
    (programme) => isMarketOffer(programme) && desiredBy(station, programme),
  );
  desired.sort(
    (a, b) =>
      scopeRank(a) - scopeRank(b) ||
      prestigeOf(b) - prestigeOf(a) ||
      a.id - b.id,
  );
  let buys = 0;
  for (const programme of desired) {
    if (buys >= MAX_LICENSE_BUY_PER_TURN) break;
    const cost = programme.licenceCost;
    if (station.cash < cost * reserve) continue;
    if (station.cash - cost < floor) continue;
    if (acquireLicence(state, station.id, programme)) {
      buys += 1;
      if (programme.licenceCost >= RIVAL_NEWS_LICENCE_COST) {
        announce(state, 'rivalLicence', {
          station: station.name,
          title: programme.title,
          cost: programme.licenceCost,
        });
      }
    }
  }
}

function findSlotForProgramme(
  schedule: number[][],
  programme: Programme,
): { channel: number; cell: number } | null {
  const cellCount = cellsForDuration(programme.durationMin);
  for (const zone of FILL_ZONES) {
    const lastCell = zone.firstCell + zone.cellCount - cellCount;
    for (let channel = 0; channel < schedule.length; channel += 1) {
      for (let cell = zone.firstCell; cell <= lastCell; cell += 1) {
        if (canPlaceAt(schedule, channel, cell, cellCount).ok) return { channel, cell };
      }
    }
  }
  return null;
}

function placeCandidate(station: Station, programme: Programme): boolean {
  const slot = findSlotForProgramme(station.schedule, programme);
  if (!slot) return false;
  const result = placeProgramme(station.schedule, slot.channel, slot.cell, programme.id, programme.durationMin);
  return result.ok;
}

// Prestige weighted by freshness so fills prefer rested titles; this keeps
// broadcast audiences (and therefore contract forecasts) stable over time.
function fillScoreOf(programme: Programme): number {
  return prestigeOf(programme) * freshnessFor(programme.fatigue);
}

function rivalFillsSchedule(state: GameState, station: Station): void {
  if (requiredCellsMet(station.schedule)) return;
  const candidates = candidateProgrammes(state, station).sort(
    (a, b) => fillScoreOf(b) - fillScoreOf(a) || a.id - b.id,
  );
  if (candidates.length === 0) return;
  // Spread placements across distinct titles to avoid repetition penalties
  // and fatigue concentration; reuse only as a last resort.
  const used = new Set<number>();
  let attempts = 0;
  while (!requiredCellsMet(station.schedule) && attempts < MAX_FILL_ATTEMPTS) {
    attempts += 1;
    let placed = false;
    for (const programme of candidates) {
      if (used.has(programme.id)) continue;
      if (placeCandidate(station, programme)) {
        used.add(programme.id);
        placed = true;
        break;
      }
    }
    if (!placed) {
      for (const programme of candidates) {
        if (!used.has(programme.id)) continue;
        if (placeCandidate(station, programme)) {
          placed = true;
          break;
        }
      }
    }
    if (!placed) return;
  }
}

function contractValue(contract: Contract): number {
  return contract.paymentKind === 'lumpSum' ? contract.amount : contract.amount * contract.requiredBroadcasts;
}

// Best expected segment-viewer sum across the station's current blocks for the
// offer's segments, using the engine's own (pure) forecast.
function expectedSegmentViewers(state: GameState, station: Station, offer: Contract): number {
  let best = 0;
  for (const block of blocksInSchedule(station.schedule, state.catalogue)) {
    const view = forecast(state, station.id, block.programmeId, block.channel, block.startCell);
    let sum = 0;
    for (const result of view.segments) {
      if (offer.segments.includes(result.segment)) sum += result.viewers;
    }
    if (sum > best) best = sum;
  }
  return best;
}

function byValue(offers: readonly Contract[]): Contract[] {
  return [...offers].sort((a, b) => contractValue(b) - contractValue(a) || a.id - b.id);
}

function signBestOffer(state: GameState, station: Station, offers: readonly Contract[], margin: number): Contract | null {
  // Sign the best offer the schedule can plausibly deliver; infeasible offers
  // would only earn penalties.
  for (const offer of offers) {
    const expected = expectedSegmentViewers(state, station, offer);
    if (expected < offer.minSegmentViewers * margin) continue;
    return signContractOffer(state, station.id, offer.id);
  }
  return null;
}

// Only big signings reach the news feed; routine deals stay quiet.
function announceRivalContract(state: GameState, station: Station, contract: Contract): void {
  const value = contractValue(contract);
  if (value < RIVAL_NEWS_CONTRACT_VALUE) return;
  announce(state, 'rivalContract', {
    station: station.name,
    advertiser: contract.advertiser,
    amount: value,
  });
}

function rivalSignsContracts(state: GameState, station: Station): void {
  if (station.cash < SIGN_CASH_GATE) return;
  const owned = state.contracts.filter((contract) => contract.stationId === station.id).length;
  if (owned >= MAX_ACTIVE_CONTRACTS) return;
  // Leave at least one visible offer on the market for the player.
  if (state.offers.length < SIGN_POOL_BUFFER) return;
  const niche = nicheGenreFor(station);
  const preferred = byValue(
    state.offers.filter((offer) => niche === null || offer.genre === niche || offer.genre === null),
  );
  const signedPreferred = signBestOffer(state, station, preferred, SIGN_MARGIN);
  if (signedPreferred) {
    announceRivalContract(state, station, signedPreferred);
    return;
  }
  if (niche === null) return;
  // Niche-only offers can vanish for long stretches; fall back to any offer
  // at the same margin rather than starving for income. A higher fallback
  // margin was measured as dead code: niche-only schedules rarely forecast
  // above it for off-niche offers, so specialists signed almost nothing.
  const preferredIds = new Set(preferred.map((offer) => offer.id));
  const fallback = byValue(state.offers.filter((offer) => !preferredIds.has(offer.id)));
  const signedFallback = signBestOffer(state, station, fallback, SIGN_MARGIN);
  if (signedFallback) announceRivalContract(state, station, signedFallback);
}

// Specialists anchor productions on their niche genre; everyone else follows
// the current market trend (genre popularity). Both are deterministic, so no
// RNG is spent at start time — the completion draw stays the only roll.
function productionGenreFor(state: GameState, station: Station): Genre {
  const niche = nicheGenreFor(station);
  if (niche) return niche;
  let best: Genre = GENRES[0] ?? 'serie';
  let bestPopularity = -1;
  for (const genre of GENRES) {
    const popularity = state.genrePopularity[genre] ?? 50;
    if (popularity > bestPopularity) {
      bestPopularity = popularity;
      best = genre;
    }
  }
  return best;
}

// Highest tier the station can afford while keeping its style reserve and
// working floor intact; null when even the low tier is out of reach.
function productionTierFor(station: Station): ProductionTier | null {
  for (const tier of [...PRODUCTION_TIER_IDS].reverse()) {
    const config = PRODUCTION_TIERS[tier];
    if (station.cash < config.cost * reserveFactorFor(station)) continue;
    if (station.cash - config.cost < cashFloorFor(station)) continue;
    return tier;
  }
  return null;
}

// Rivals produce original titles like the player (MASTER_SPEC §12: same rules,
// no cheating). Completed titles become permanent in-house assets via the
// shared completeProductions path and count toward the ownership cap exactly
// like acquired flat licences.
function rivalProduces(state: GameState, station: Station): void {
  if (state.day % PRODUCTION_CYCLE_DAYS !== 0) return;
  if (state.productions.some((entry) => entry.stationId === station.id)) return;
  const owned = state.catalogue.filter(
    (programme) => programme.heldBy === station.id && programme.licenceType === 'flat',
  ).length;
  if (owned >= MAX_LICENSES_OWNED) return;
  const tier = productionTierFor(station);
  if (!tier) return;
  startProduction(state, station, tier, productionGenreFor(state, station));
}

// Rivals turn in-house hits into sequels like the player (MASTER_SPEC §11):
// discounted mid-tier builds that re-use a known audience. Growth stays
// bounded because every sequel result is a permanent flat title counting
// toward MAX_LICENSES_OWNED, and a parent with a sequel still in flight is
// skipped so one hit is never double-booked.
function rivalSequels(state: GameState, station: Station): void {
  if (state.day % SEQUEL_CYCLE_DAYS !== 0) return;
  if (state.productions.some((entry) => entry.stationId === station.id)) return;
  const owned = state.catalogue.filter(
    (programme) => programme.heldBy === station.id && programme.licenceType === 'flat',
  ).length;
  if (owned >= MAX_LICENSES_OWNED) return;
  if (station.cash < SEQUEL_COST * reserveFactorFor(station)) return;
  if (station.cash - SEQUEL_COST < cashFloorFor(station)) return;
  const hits = state.catalogue.filter(
    (programme) =>
      programme.heldBy === station.id &&
      programme.inHouse === true &&
      programme.quality >= PRODUCTION_HIT_QUALITY &&
      !state.productions.some((entry) => entry.parentId === programme.id),
  );
  hits.sort((a, b) => b.quality - a.quality || a.id - b.id);
  const parent = hits[0];
  if (!parent) return;
  startSequel(state, station, parent);
}

// Rivals also fund marketing pushes for their best in-house title on a fixed
// cycle (MASTER_SPEC §11): double down on what already works, one push per
// turn, always inside the reserve and floor so cash stays safe.
function rivalMarketsTitles(state: GameState, station: Station): void {
  if (state.day % MARKETING_CYCLE_DAYS !== 0) return;
  if (station.cash < MARKETING_PUSH_COST * reserveFactorFor(station)) return;
  if (station.cash - MARKETING_PUSH_COST < cashFloorFor(station)) return;
  const candidates = state.catalogue.filter(
    (programme) => programme.heldBy === station.id && programme.inHouse === true,
  );
  candidates.sort((a, b) => prestigeOf(b) - prestigeOf(a) || a.id - b.id);
  const target = candidates[0];
  if (!target) return;
  marketingPush(state, station, target);
}

function rivalBuilds(state: GameState, station: Station): void {
  if (station.style !== 'builder') return;
  if (station.channels < MAX_CHANNELS) {
    const channelCost = BUILDING_UPGRADE_BASE_COST;
    if (station.cash < channelCost * BUILDER_RESERVE) return;
    station.cash -= channelCost;
    station.channels += 1;
    station.coverage += COVERAGE_PER_CHANNEL;
    station.schedule = resizeSchedule(station.schedule, station.channels);
    announce(state, 'rivalChannel', { station: station.name });
    return;
  }
  // Channels maxed out: builders keep expanding via the transmitter mast.
  if (station.towerLevel < MAX_TOWER_LEVEL) {
    const towerCost = transmissionUpgradeCostFor(station);
    if (station.cash < towerCost * BUILDER_RESERVE) return;
    station.cash -= towerCost;
    station.towerLevel += 1;
    station.coverage += COVERAGE_PER_TOWER_LEVEL;
    announce(state, 'rivalTower', { station: station.name });
    return;
  }
  // Mast maxed out: well-funded builders go nationwide with a satellite
  // uplink — the priciest lever, so the reserve gate stays strict.
  if (station.satellite) return;
  if (station.cash < SATELLITE_COST * BUILDER_RESERVE) return;
  station.cash -= SATELLITE_COST;
  station.satellite = true;
  station.coverage += SATELLITE_COVERAGE;
  announce(state, 'rivalSatellite', { station: station.name });
}

function rivalTakesLoan(state: GameState, station: Station): void {
  if (station.cash >= LOAN_CASH_TRIGGER) return;
  const capacity = loanCapacity(state, station);
  const wanted = Math.min(capacity, LOAN_TARGET);
  if (wanted < LOAN_MIN) return;
  takeLoan(state, station.id, wanted);
  announce(state, 'rivalLoan', { station: station.name, amount: wanted });
}

// Programme ids whose current block still forecasts above an active contract's
// segment threshold; rotation keeps those blocks untouched.
function contractProtectedIds(state: GameState, station: Station): Set<number> {
  const protectedIds = new Set<number>();
  const active = state.contracts.filter((contract) => contract.stationId === station.id);
  if (active.length === 0) return protectedIds;
  for (const block of blocksInSchedule(station.schedule, state.catalogue)) {
    for (const contract of active) {
      const view = forecast(state, station.id, block.programmeId, block.channel, block.startCell);
      let sum = 0;
      for (const result of view.segments) {
        if (contract.segments.includes(result.segment)) sum += result.viewers;
      }
      if (sum >= contract.minSegmentViewers) {
        protectedIds.add(block.programmeId);
        break;
      }
    }
  }
  return protectedIds;
}

// Periodic schedule rotation: clearing and refilling with rested titles stops
// fatigue from collapsing contract forecasts mid-fulfilment. A full clear used
// to delete the titles active contracts depend on and the prestige refill
// rarely brought them back, so contracts stalled and failed on penalties;
// blocks that still qualify for an active contract are kept in place. The
// START_DAY guard keeps the very first turn (and unit tests that call
// runRivalTurn directly on day 1) unaffected.
function rivalRotatesSchedule(state: GameState, station: Station): void {
  if (state.day <= START_DAY) return;
  if (state.day % SCHEDULE_ROTATION_DAYS !== 0) return;
  const protectedIds = contractProtectedIds(state, station);
  for (const block of blocksInSchedule(station.schedule, state.catalogue)) {
    if (protectedIds.has(block.programmeId)) continue;
    clearRange(station.schedule, block.channel, block.startCell, block.cellCount);
  }
}

// One deterministic AI turn per rival, executed during day resolution.
export function runRivalTurn(state: GameState, station: Station): void {
  if (!station.alive || station.isPlayer) return;
  rivalBuysLicences(state, station);
  rivalRotatesSchedule(state, station);
  rivalFillsSchedule(state, station);
  rivalSignsContracts(state, station);
  rivalBuilds(state, station);
  rivalProduces(state, station);
  rivalSequels(state, station);
  rivalMarketsTitles(state, station);
  rivalTakesLoan(state, station);
}
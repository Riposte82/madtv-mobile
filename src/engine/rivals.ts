import { signContractOffer } from './ads';
import { BUILDING_UPGRADE_BASE_COST, COVERAGE_PER_CHANNEL, GENRES, MAX_CHANNELS } from './config';
import { acquireLicence, canBroadcastLicence, isMarketOffer } from './licensing';
import { findFirstFreeSlot, placeProgramme, requiredCellsMet, resizeSchedule } from './schedule';
import type { Contract, GameState, Genre, Programme, Station } from './types';

const MAX_FILL_ATTEMPTS = 24;
const SPECIALIST_RESERVE = 1.5;
const AGGRESSOR_RESERVE = 1.2;
const BUILDER_RESERVE = 2.0;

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
  for (const programme of state.catalogue) {
    if (!isMarketOffer(programme)) continue;
    if (!desiredBy(station, programme)) continue;
    const cost = programme.licenceCost;
    if (station.cash >= cost * reserve) {
      acquireLicence(state, station.id, programme);
    }
  }
}

function rivalFillsSchedule(state: GameState, station: Station): void {
  if (requiredCellsMet(station.schedule)) return;
  const candidates = candidateProgrammes(state, station).sort((a, b) => prestigeOf(b) - prestigeOf(a));
  if (candidates.length === 0) return;
  let attempts = 0;
  while (!requiredCellsMet(station.schedule) && attempts < MAX_FILL_ATTEMPTS) {
    attempts += 1;
    const slot = findFirstFreeSlot(station.schedule, 2);
    if (!slot) return;
    let placed = false;
    for (const programme of candidates) {
      const result = placeProgramme(station.schedule, slot.channel, slot.cell, programme.id, programme.durationMin);
      if (result.ok) {
        placed = true;
        break;
      }
    }
    if (!placed) return;
  }
}

function contractValue(contract: Contract): number {
  return contract.paymentKind === 'lumpSum' ? contract.amount : contract.amount * contract.requiredBroadcasts;
}

function rivalSignsContracts(state: GameState, station: Station): void {
  if (station.style === 'builder') return;
  if (station.cash < 60_000) return;
  const owned = state.contracts.filter((contract) => contract.stationId === station.id).length;
  if (owned >= 2) return;
  const niche = nicheGenreFor(station);
  const offers = state.offers
    .filter((offer) => (niche === null ? true : offer.genre === niche || offer.genre === null))
    .sort((a, b) => contractValue(b) - contractValue(a) || a.id - b.id);
  const best = offers[0];
  if (best) signContractOffer(state, station.id, best.id);
}

function rivalBuilds(state: GameState, station: Station): void {
  if (station.style !== 'builder') return;
  if (station.channels >= MAX_CHANNELS) return;
  const cost = BUILDING_UPGRADE_BASE_COST;
  if (station.cash < cost * BUILDER_RESERVE) return;
  station.cash -= cost;
  station.channels += 1;
  station.coverage += COVERAGE_PER_CHANNEL;
  station.schedule = resizeSchedule(station.schedule, station.channels);
}

// One deterministic AI turn per rival, executed during day resolution.
export function runRivalTurn(state: GameState, station: Station): void {
  if (!station.alive || station.isPlayer) return;
  rivalBuysLicences(state, station);
  rivalFillsSchedule(state, station);
  rivalSignsContracts(state, station);
  rivalBuilds(state, station);
}
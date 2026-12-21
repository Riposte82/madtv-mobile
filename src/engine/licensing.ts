import { addLedgerEntry } from './finance';
import type { GameState, GameEvent, Programme } from './types';

export const YEAR_SCOPE_DAYS = 365;

// A programme is on the open market when it has a flat licence nobody holds yet.
export function isMarketOffer(programme: Programme): boolean {
  return programme.licenceType === 'flat' && programme.heldBy === null;
}

export function marketOfferIds(state: GameState): number[] {
  const ids: number[] = [];
  for (const programme of state.catalogue) {
    if (isMarketOffer(programme)) ids.push(programme.id);
  }
  return ids;
}

export function licenceExpiryFor(day: number, programme: Programme): number | null {
  if (programme.licenceScope === 'open') return null;
  if (programme.licenceScope === 'year') return day + YEAR_SCOPE_DAYS;
  return null;
}

export function canBroadcastLicence(state: GameState, stationId: number, programme: Programme): boolean {
  switch (programme.licenceType) {
    case 'free':
      return true;
    case 'perBroadcast':
      return true;
    case 'flat':
      return programme.heldBy === stationId && (programme.licenceExpiryDay === null || programme.licenceExpiryDay > state.day);
    default:
      return false;
  }
}

export function acquisitionCost(programme: Programme): number {
  return programme.licenceCost;
}

export function acquireLicence(state: GameState, stationId: number, programme: Programme): boolean {
  if (!isMarketOffer(programme)) return false;
  const station = state.stations[stationId];
  if (!station || station.cash < acquisitionCost(programme)) return false;
  station.cash -= acquisitionCost(programme);
  addLedgerEntry(state, station.id, state.day, `Lizenz · ${programme.title}`, -acquisitionCost(programme));
  programme.heldBy = stationId;
  programme.licenceExpiryDay = licenceExpiryFor(state.day, programme);
  return true;
}

export function perBroadcastFee(programme: Programme): number {
  return programme.licenceType === 'perBroadcast' ? programme.perBroadcastCost : 0;
}

export interface ExpiredLicence {
  programmeId: number;
  stationId: number;
}

// Clears flat licences whose term ended; caller turns the results into events.
export function checkExpiries(state: GameState, asOfDay = state.day): ExpiredLicence[] {
  const expired: ExpiredLicence[] = [];
  for (const programme of state.catalogue) {
    if (programme.licenceType !== 'flat' || programme.heldBy === null) continue;
    const expiry = programme.licenceExpiryDay;
    if (expiry !== null && expiry <= asOfDay) {
      expired.push({ programmeId: programme.id, stationId: programme.heldBy });
      programme.heldBy = null;
      programme.licenceExpiryDay = null;
    }
  }
  return expired;
}

export function expiryEvents(state: GameState, expired: readonly ExpiredLicence[]): GameEvent[] {
  return expired.map((entry) => ({
    type: 'licenceExpired' as const,
    programmeId: entry.programmeId,
    day: state.day,
  }));
}
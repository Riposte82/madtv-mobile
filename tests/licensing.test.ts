import { describe, expect, it } from 'vitest';
import { YEAR_SCOPE_DAYS, acquireLicence, canBroadcastLicence, checkExpiries, isMarketOffer, licenceExpiryFor } from '../src/engine/licensing';
import { createGame } from '../src/engine/sim';

describe('licensing', () => {
  it('identifies flat licences on the open market', () => {
    const state = createGame('licensing-test');
    const flat = state.catalogue.find((programme) => programme.licenceType === 'flat')!;
    const free = state.catalogue.find((programme) => programme.licenceType === 'free')!;
    expect(isMarketOffer(flat)).toBe(true);
    expect(isMarketOffer(free)).toBe(false);
    flat.heldBy = 2;
    expect(isMarketOffer(flat)).toBe(false);
  });

  it('acquisition deducts cash and sets holder plus expiry', () => {
    const state = createGame('licensing-acquire');
    const flat = state.catalogue.find((programme) => programme.licenceType === 'flat' && programme.licenceScope === 'year')!;
    const station = state.stations[0]!;
    const before = station.cash;
    expect(acquireLicence(state, 0, flat)).toBe(true);
    expect(station.cash).toBe(before - flat.licenceCost);
    expect(flat.heldBy).toBe(0);
    expect(flat.licenceExpiryDay).toBe(state.day + YEAR_SCOPE_DAYS);
    // Only the owner may broadcast it now.
    expect(canBroadcastLicence(state, 0, flat)).toBe(true);
    expect(canBroadcastLicence(state, 1, flat)).toBe(false);
    // Re-acquisition is refused.
    expect(acquireLicence(state, 1, flat)).toBe(false);
  });

  it('open-scope flat licences never expire', () => {
    const state = createGame('licensing-open');
    const open = state.catalogue.find((programme) => programme.licenceType === 'flat' && programme.licenceScope === 'open')!;
    expect(licenceExpiryFor(100, open)).toBeNull();
    acquireLicence(state, 0, open);
    expect(open.licenceExpiryDay).toBeNull();
  });

  it('acquisition fails without enough cash', () => {
    const state = createGame('licensing-broke');
    const expensive = state.catalogue
      .filter((programme) => programme.licenceType === 'flat')
      .sort((a, b) => b.licenceCost - a.licenceCost)[0]!;
    state.stations[0]!.cash = 0;
    expect(acquireLicence(state, 0, expensive)).toBe(false);
    expect(expensive.heldBy).toBeNull();
  });

  it('expired flat licences are released and reported', () => {
    const state = createGame('licensing-expiry');
    const flat = state.catalogue.find((programme) => programme.licenceType === 'flat' && programme.licenceScope === 'year')!;
    acquireLicence(state, 0, flat);
    state.day = (flat.licenceExpiryDay ?? 0) - 1;
    expect(canBroadcastLicence(state, 0, flat)).toBe(true);
    expect(checkExpiries(state)).toHaveLength(0);
    state.day = flat.licenceExpiryDay!;
    const expired = checkExpiries(state);
    expect(expired).toEqual([{ programmeId: flat.id, stationId: 0 }]);
    expect(flat.heldBy).toBeNull();
    expect(canBroadcastLicence(state, 0, flat)).toBe(false);
  });
});
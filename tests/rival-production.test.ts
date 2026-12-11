import { describe, expect, it } from 'vitest';
import { GENRES, PRODUCTION_TIERS } from '../src/engine/config';
import { canBroadcastLicence, isMarketOffer } from '../src/engine/licensing';
import { completeProductions } from '../src/engine/production';
import { runRivalTurn } from '../src/engine/rivals';
import { createGame } from '../src/engine/sim';

// Rival production only fires on the 21-day cycle; the tests pin the day so
// the policy step is reachable without resolving weeks of days.
const PRODUCTION_CYCLE_DAYS = 21;

function clearMarketOffers(state: ReturnType<typeof createGame>, holderId: number): void {
  for (const programme of state.catalogue) {
    if (programme.licenceType === 'flat' && programme.heldBy === null) {
      programme.heldBy = holderId;
    }
  }
}

describe('rival original production', () => {
  it('produces on the cycle when cash keeps the style reserve and floor', () => {
    const state = createGame('rival-prod-cycle');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS;
    const cashBefore = aggressor.cash;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    const production = state.productions[0]!;
    expect(production.stationId).toBe(aggressor.id);
    // Aggressor reserve 1.2, floor 70k: mid (150k) is the highest affordable
    // tier with 250k cash; high (320k) fails the reserve gate.
    expect(production.tier).toBe('mid');
    expect(production.endsDay).toBe(PRODUCTION_CYCLE_DAYS + PRODUCTION_TIERS.mid.days);
    expect(aggressor.cash).toBe(cashBefore - PRODUCTION_TIERS.mid.cost);
    const entry = state.ledger.find((item) => item.stationId === aggressor.id && item.label === 'Eigenproduktion');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-PRODUCTION_TIERS.mid.cost);
  });

  it('specialists anchor productions on their niche genre', () => {
    const state = createGame('rival-prod-niche');
    const specialist = state.stations[2]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS;
    runRivalTurn(state, specialist);
    expect(state.productions).toHaveLength(1);
    // Niche derives from the station id, same rule as licence buying.
    expect(state.productions[0]!.genre).toBe(GENRES[(specialist.id * 5 + 3) % GENRES.length]);
  });

  it('non-specialists follow the current genre trend', () => {
    const state = createGame('rival-prod-trend');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS;
    // Fresh game: every genre sits at the 50 base, so the first genre wins
    // the deterministic trend pick.
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    expect(state.productions[0]!.genre).toBe(GENRES[0]);
  });

  it('does not produce between cycle days', () => {
    const state = createGame('rival-prod-offcycle');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS + 1;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
  });

  it('skips production when cash cannot keep the working floor', () => {
    const state = createGame('rival-prod-poor');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    // 100k: mid fails the reserve gate (180k), low fails the 70k floor after
    // payment; above the 40k loan trigger, so no loan either.
    aggressor.cash = 100_000;
    state.day = PRODUCTION_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
    expect(aggressor.cash).toBe(100_000);
    expect(state.loans).toHaveLength(0);
  });

  it('never runs two productions for one station', () => {
    const state = createGame('rival-prod-single');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
  });

  it('stops producing once the ownership cap is reached', () => {
    const state = createGame('rival-prod-cap');
    const aggressor = state.stations[1]!;
    // Six owned flat titles exhaust MAX_LICENSES_OWNED; the policy must not
    // add more permanent assets on top.
    let owned = 0;
    for (const programme of state.catalogue) {
      if (owned >= 6) break;
      programme.licenceType = 'flat';
      programme.heldBy = aggressor.id;
      owned += 1;
    }
    state.day = PRODUCTION_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
  });

  it('a finished rival production becomes a permanent in-house title', () => {
    const state = createGame('rival-prod-complete');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    state.day = PRODUCTION_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    const production = state.productions[0]!;
    production.endsDay = state.day;
    const catalogueBefore = state.catalogue.length;
    completeProductions(state);
    expect(state.productions).toHaveLength(0);
    expect(state.catalogue.length).toBe(catalogueBefore + 1);
    const produced = state.catalogue[state.catalogue.length - 1]!;
    expect(produced.heldBy).toBe(aggressor.id);
    expect(produced.licenceType).toBe('flat');
    expect(produced.licenceScope).toBe('open');
    expect(produced.licenceExpiryDay).toBeNull();
    expect(isMarketOffer(produced)).toBe(false);
    expect(canBroadcastLicence(state, aggressor.id, produced)).toBe(true);
    // The player cannot air a rival in-house title.
    expect(canBroadcastLicence(state, state.stations[0]!.id, produced)).toBe(false);
  });
});
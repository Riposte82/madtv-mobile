import { describe, expect, it } from 'vitest';
import {
  MARKETING_PUSH_COST,
  MARKETING_PUSH_POPULARITY_DELTA,
  PRODUCTION_TIERS,
  SEQUEL_COST,
} from '../src/engine/config';
import { PRODUCTION_HIT_QUALITY } from '../src/engine/events';
import { runRivalTurn } from '../src/engine/rivals';
import { createGame } from '../src/engine/sim';
import type { GameState, Programme, Station } from '../src/engine/types';

// Rival depth steps only fire on their own cycles; the tests pin the day so
// the policy steps are reachable without resolving weeks of days.
const SEQUEL_CYCLE_DAYS = 30;
const MARKETING_CYCLE_DAYS = 14;

function clearMarketOffers(state: GameState, holderId: number): void {
  for (const programme of state.catalogue) {
    if (programme.licenceType === 'flat' && programme.heldBy === null) {
      programme.heldBy = holderId;
    }
  }
}

// Removes visible offers so rival contract signing cannot move cash during
// the turn under test; the depth policies themselves never touch offers.
function disableContractMarket(state: GameState): void {
  state.offers = [];
}

// Registers a synthetic in-house title for the given station so policy tests
// do not depend on which quality a seeded production roll happens to yield.
function addInHouseProgramme(
  state: GameState,
  owner: Station,
  overrides: Partial<Programme>,
): Programme {
  const programme: Programme = {
    ...state.catalogue[0]!,
    id: state.catalogue.length,
    title: `Test-Titel ${state.catalogue.length}`,
    heldBy: owner.id,
    licenceType: 'flat',
    licenceScope: 'open',
    licenceExpiryDay: null,
    quality: 50,
    popularity: 60,
    inHouse: true,
    ...overrides,
  };
  state.catalogue.push(programme);
  state.catalogueByTitleId.set(programme.id, programme.id);
  return programme;
}

describe('rival sequel policy', () => {
  it('starts a mid-tier sequel of the best in-house hit on the cycle', () => {
    const state = createGame('rival-depth-sequel');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    const hit = addInHouseProgramme(state, aggressor, { quality: 85 });
    state.day = SEQUEL_CYCLE_DAYS;
    const cashBefore = aggressor.cash;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    const production = state.productions[0]!;
    expect(production.stationId).toBe(aggressor.id);
    expect(production.tier).toBe('mid');
    expect(production.parentId).toBe(hit.id);
    expect(production.genre).toBe(hit.genre);
    expect(production.endsDay).toBe(SEQUEL_CYCLE_DAYS + PRODUCTION_TIERS.mid.days);
    expect(aggressor.cash).toBe(cashBefore - SEQUEL_COST);
    const entry = state.ledger.find(
      (item) => item.stationId === aggressor.id && item.label === 'Sequel',
    );
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-SEQUEL_COST);
  });

  it('picks the highest-quality hit when several qualify', () => {
    const state = createGame('rival-depth-sequel-best');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    const weaker = addInHouseProgramme(state, aggressor, { quality: 82 });
    const stronger = addInHouseProgramme(state, aggressor, { quality: 95 });
    state.day = SEQUEL_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    expect(state.productions[0]!.parentId).toBe(stronger.id);
    expect(state.productions[0]!.parentId).not.toBe(weaker.id);
  });

  it('does not sequel between cycle days', () => {
    const state = createGame('rival-depth-sequel-offcycle');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    addInHouseProgramme(state, aggressor, { quality: 85 });
    state.day = SEQUEL_CYCLE_DAYS - 1;
    const cashBefore = aggressor.cash;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
    expect(aggressor.cash).toBe(cashBefore);
  });

  it('skips sequels without an in-house hit', () => {
    const state = createGame('rival-depth-sequel-nohit');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    // In-house but below the hit threshold: not a sequel parent.
    addInHouseProgramme(state, aggressor, { quality: PRODUCTION_HIT_QUALITY - 1 });
    state.day = SEQUEL_CYCLE_DAYS;
    const cashBefore = aggressor.cash;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
    expect(aggressor.cash).toBe(cashBefore);
  });

  it('blocks sequels while a fresh production runs', () => {
    const state = createGame('rival-depth-sequel-busy');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    state.day = 21;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(1);
    const cashAfterProduction = aggressor.cash;
    addInHouseProgramme(state, aggressor, { quality: 90 });
    state.day = SEQUEL_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    // The in-flight production (ends day 33) still owns the studio slot.
    expect(state.productions).toHaveLength(1);
    expect(aggressor.cash).toBe(cashAfterProduction);
    const sequelEntry = state.ledger.find(
      (item) => item.stationId === aggressor.id && item.label === 'Sequel',
    );
    expect(sequelEntry).toBeUndefined();
  });

  it('skips sequels when cash cannot keep reserve and floor', () => {
    const state = createGame('rival-depth-sequel-poor');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    addInHouseProgramme(state, aggressor, { quality: 85 });
    // 100k fails the aggressor reserve gate (100k * 1.2 = 120k) and the
    // floor after payment; above the 40k loan trigger, so no loan either.
    aggressor.cash = 100_000;
    state.day = SEQUEL_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
    expect(aggressor.cash).toBe(100_000);
    expect(state.loans).toHaveLength(0);
  });

  it('stops sequencing once the ownership cap is reached', () => {
    const state = createGame('rival-depth-sequel-cap');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    const hit = addInHouseProgramme(state, aggressor, { quality: 85 });
    // Five more owned flat titles plus the hit exhaust MAX_LICENSES_OWNED;
    // sequel results would add more permanent assets on top.
    let extra = 0;
    for (const programme of state.catalogue) {
      if (extra >= 5) break;
      if (programme.id === hit.id) continue;
      programme.licenceType = 'flat';
      programme.heldBy = aggressor.id;
      extra += 1;
    }
    state.day = SEQUEL_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(state.productions).toHaveLength(0);
  });
});

describe('rival marketing push policy', () => {
  it('pushes the best in-house title on the cycle', () => {
    const state = createGame('rival-depth-marketing');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    const title = addInHouseProgramme(state, aggressor, { quality: 50 });
    state.day = MARKETING_CYCLE_DAYS;
    const cashBefore = aggressor.cash;
    const popularityBefore = title.popularity;
    runRivalTurn(state, aggressor);
    expect(aggressor.cash).toBe(cashBefore - MARKETING_PUSH_COST);
    expect(title.popularity).toBe(popularityBefore + MARKETING_PUSH_POPULARITY_DELTA);
    const entry = state.ledger.find(
      (item) => item.stationId === aggressor.id && item.label === 'Marketing',
    );
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-MARKETING_PUSH_COST);
    const news = state.news.find((item) => item.key === 'marketingPush');
    expect(news).toBeDefined();
    expect(news!.params.title).toBe(title.title);
  });

  it('targets the highest-prestige in-house title only', () => {
    const state = createGame('rival-depth-marketing-best');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    const weaker = addInHouseProgramme(state, aggressor, { quality: 40, popularity: 30 });
    const stronger = addInHouseProgramme(state, aggressor, { quality: 70, popularity: 80 });
    state.day = MARKETING_CYCLE_DAYS;
    const weakerBefore = weaker.popularity;
    const strongerBefore = stronger.popularity;
    runRivalTurn(state, aggressor);
    expect(stronger.popularity).toBe(strongerBefore + MARKETING_PUSH_POPULARITY_DELTA);
    expect(weaker.popularity).toBe(weakerBefore);
  });

  it('does not market between cycle days or without in-house titles', () => {
    const state = createGame('rival-depth-marketing-quiet');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    state.day = MARKETING_CYCLE_DAYS - 1;
    let cashBefore = aggressor.cash;
    runRivalTurn(state, aggressor);
    expect(aggressor.cash).toBe(cashBefore);
    const title = addInHouseProgramme(state, aggressor, { quality: 50 });
    state.day = MARKETING_CYCLE_DAYS;
    cashBefore = aggressor.cash;
    const popularityBefore = title.popularity;
    runRivalTurn(state, aggressor);
    expect(aggressor.cash).toBe(cashBefore - MARKETING_PUSH_COST);
    expect(title.popularity).toBe(popularityBefore + MARKETING_PUSH_POPULARITY_DELTA);
  });

  it('skips the push when cash cannot keep reserve and floor', () => {
    const state = createGame('rival-depth-marketing-poor');
    const aggressor = state.stations[1]!;
    clearMarketOffers(state, state.stations[3]!.id);
    disableContractMarket(state);
    addInHouseProgramme(state, aggressor, { quality: 50 });
    // 80k clears the reserve gate (30k) but breaks the 70k floor after
    // payment; above the 40k loan trigger, so no loan either.
    aggressor.cash = 80_000;
    state.day = MARKETING_CYCLE_DAYS;
    runRivalTurn(state, aggressor);
    expect(aggressor.cash).toBe(80_000);
    const entry = state.ledger.find(
      (item) => item.stationId === aggressor.id && item.label === 'Marketing',
    );
    expect(entry).toBeUndefined();
    expect(state.loans).toHaveLength(0);
  });
});
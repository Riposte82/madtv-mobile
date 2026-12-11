import { produceProgramme } from './catalog';
import { MARKETING_PUSH_COST, PRODUCTION_TIERS, SEQUEL_COST, SEQUEL_QUALITY_BONUS } from './config';
import { addLedgerEntry } from './finance';
import { emit, PRODUCTION_HIT_QUALITY } from './events';
import type { ActiveProduction, GameState, Genre, ProductionTier, Programme, Station } from './types';

export type StartProductionResult =
  | { ok: true; production: ActiveProduction }
  | { ok: false; reason: 'productionInProgress' | 'insufficientFunds' };

export type StartSequelResult =
  | { ok: true; production: ActiveProduction }
  | { ok: false; reason: 'notInHouse' | 'notHit' | 'productionInProgress' | 'insufficientFunds' };

export function startProduction(
  state: GameState,
  station: Station,
  tier: ProductionTier,
  genre: Genre,
): StartProductionResult {
  const config = PRODUCTION_TIERS[tier];
  if (state.productions.some((entry) => entry.stationId === station.id)) {
    return { ok: false, reason: 'productionInProgress' };
  }
  if (station.cash < config.cost) {
    return { ok: false, reason: 'insufficientFunds' };
  }
  station.cash -= config.cost;
  addLedgerEntry(state, station.id, state.day, 'Eigenproduktion', -config.cost);
  const production: ActiveProduction = {
    id: state.nextProductionId,
    stationId: station.id,
    tier,
    genre,
    startedDay: state.day,
    endsDay: state.day + config.days,
    parentId: null,
  };
  state.nextProductionId += 1;
  state.productions.push(production);
  return { ok: true, production };
}

// Sequels (MASTER_SPEC §11) reuse a hit title: discounted cost, mid-tier build
// time, the parent's genre, and a quality/popularity boost from the known
// audience. Only genuine in-house hits qualify.
export function startSequel(state: GameState, station: Station, parent: Programme): StartSequelResult {
  if (parent.heldBy !== station.id || parent.inHouse !== true) {
    return { ok: false, reason: 'notInHouse' };
  }
  if (parent.quality < PRODUCTION_HIT_QUALITY) {
    return { ok: false, reason: 'notHit' };
  }
  if (state.productions.some((entry) => entry.stationId === station.id)) {
    return { ok: false, reason: 'productionInProgress' };
  }
  if (station.cash < SEQUEL_COST) {
    return { ok: false, reason: 'insufficientFunds' };
  }
  station.cash -= SEQUEL_COST;
  addLedgerEntry(state, station.id, state.day, 'Sequel', -SEQUEL_COST);
  const config = PRODUCTION_TIERS.mid;
  const production: ActiveProduction = {
    id: state.nextProductionId,
    stationId: station.id,
    tier: 'mid',
    genre: parent.genre,
    startedDay: state.day,
    endsDay: state.day + config.days,
    parentId: parent.id,
  };
  state.nextProductionId += 1;
  state.productions.push(production);
  return { ok: true, production };
}

// Marketing push (MASTER_SPEC §11): pay cash to lift an in-house title's
// popularity; the news and popularity effects travel as a bus event.
export type MarketingPushResult =
  | { ok: true }
  | { ok: false; reason: 'notInHouse' | 'insufficientFunds' };

export function marketingPush(state: GameState, station: Station, programme: Programme): MarketingPushResult {
  if (programme.heldBy !== station.id || programme.inHouse !== true) {
    return { ok: false, reason: 'notInHouse' };
  }
  if (station.cash < MARKETING_PUSH_COST) {
    return { ok: false, reason: 'insufficientFunds' };
  }
  station.cash -= MARKETING_PUSH_COST;
  addLedgerEntry(state, station.id, state.day, 'Marketing', -MARKETING_PUSH_COST);
  emit(state, {
    type: 'marketingPush',
    stationId: station.id,
    programmeId: programme.id,
    day: state.day,
  });
  return { ok: true };
}

// Completes every finished in-house production during day resolution. The produced
// title becomes a permanent in-house asset: flat licence, open scope, held by the
// producing station, so it never appears on the market and rivals cannot take it.
export function completeProductions(state: GameState): void {
  const finished = state.productions.filter((entry) => entry.endsDay <= state.day);
  if (finished.length === 0) return;
  const used = new Set(state.catalogue.map((programme) => programme.title));
  for (const production of finished) {
    const tier = PRODUCTION_TIERS[production.tier];
    const parentIndex = production.parentId != null ? state.catalogueByTitleId.get(production.parentId) : undefined;
    const parent = parentIndex !== undefined ? state.catalogue[parentIndex] : undefined;
    const sequel = production.parentId != null && parent !== undefined;
    const programme = produceProgramme(
      state.rng,
      production.genre,
      state.catalogue.length,
      state.year,
      used,
      production.stationId,
      sequel ? tier.qualityMean + SEQUEL_QUALITY_BONUS : tier.qualityMean,
      tier.qualitySigma,
      sequel ? Math.max(tier.popularityMean, parent!.popularity) : tier.popularityMean,
      sequel ? parent!.title : null,
    );
    state.catalogue.push(programme);
    state.catalogueByTitleId.set(programme.id, programme.id);
    emit(state, {
      type: 'productionCompleted',
      stationId: production.stationId,
      programmeId: programme.id,
      day: state.day,
    });
  }
  state.productions = state.productions.filter((entry) => entry.endsDay > state.day);
}
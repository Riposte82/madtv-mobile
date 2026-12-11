import { produceProgramme } from './catalog';
import { PRODUCTION_TIERS } from './config';
import { addLedgerEntry } from './finance';
import { emit } from './events';
import type { ActiveProduction, GameState, Genre, ProductionTier, Station } from './types';

export type StartProductionResult =
  | { ok: true; production: ActiveProduction }
  | { ok: false; reason: 'productionInProgress' | 'insufficientFunds' };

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
  };
  state.nextProductionId += 1;
  state.productions.push(production);
  return { ok: true, production };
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
    const programme = produceProgramme(
      state.rng,
      production.genre,
      state.catalogue.length,
      state.year,
      used,
      production.stationId,
      tier.qualityMean,
      tier.qualitySigma,
      tier.popularityMean,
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
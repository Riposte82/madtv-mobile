import { describe, expect, it } from 'vitest';
import { CELLS_PER_DAY, PRODUCTION_TIERS } from '../src/engine/config';
import { emit } from '../src/engine/events';
import { isMarketOffer, canBroadcastLicence } from '../src/engine/licensing';
import { createGame, applyCommand, advance } from '../src/engine/sim';
import { completeProductions, startProduction } from '../src/engine/production';
import { encodeSave, decodeSave, snapshot } from '../src/engine/serialize';

const LOW_COST = PRODUCTION_TIERS.low.cost;

describe('original programme production', () => {
  it('startProduction deducts cash, books the ledger and registers the job', () => {
    const state = createGame('prod-start');
    const player = state.stations[0]!;
    const cashBefore = player.cash;
    const catalogueBefore = state.catalogue.length;
    const result = applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'serie' });
    expect(result.ok).toBe(true);
    expect(player.cash).toBe(cashBefore - LOW_COST);
    expect(state.productions).toHaveLength(1);
    expect(state.productions[0]!.tier).toBe('low');
    expect(state.productions[0]!.genre).toBe('serie');
    expect(state.productions[0]!.startedDay).toBe(state.day);
    expect(state.productions[0]!.endsDay).toBe(state.day + PRODUCTION_TIERS.low.days);
    const entry = state.ledger.find((item) => item.label === 'Eigenproduktion');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-LOW_COST);
    expect(state.catalogue.length).toBe(catalogueBefore);
  });

  it('rejects a second production and insufficient funds', () => {
    const state = createGame('prod-validation');
    const player = state.stations[0]!;
    expect(applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'comedy' }).ok).toBe(true);
    const second = applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'drama' });
    expect(second.ok).toBe(false);
    expect(second.ok === false && second.reason).toBe('productionInProgress');
    state.productions = [];
    player.cash = LOW_COST - 1;
    const broke = applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'drama' });
    expect(broke.ok).toBe(false);
    expect(broke.ok === false && broke.reason).toBe('insufficientFunds');
    expect(player.cash).toBe(LOW_COST - 1);
    expect(state.productions).toHaveLength(0);
  });

  it('completes on the inclusive end day during resolveDay', () => {
    const state = createGame('prod-timing');
    const player = state.stations[0]!;
    const catalogueBefore = state.catalogue.length;
    applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'serie' });
    // Start day 1 with endsDay 7: after 6 rollovers day is 7 but the title is not
    // done yet; the 7th rollover resolves day 7 (endsDay 7 <= 7) and day becomes 8.
    advance(state, (PRODUCTION_TIERS.low.days + 1) * CELLS_PER_DAY);
    expect(state.day).toBe(1 + PRODUCTION_TIERS.low.days + 1);
    expect(state.productions).toHaveLength(0);
    expect(state.catalogue.length).toBe(catalogueBefore + 1);
    const produced = state.catalogue[state.catalogue.length - 1]!;
    expect(player.cash).toBeGreaterThan(0);
    expect(produced.genre).toBe('serie');
    expect(produced.country).toBe('DE');
    expect(produced.heldBy).toBe(player.id);
    expect(produced.licenceType).toBe('flat');
    expect(produced.licenceScope).toBe('open');
    expect(produced.licenceExpiryDay).toBeNull();
    expect(produced.quality).toBeGreaterThanOrEqual(5);
    expect(produced.quality).toBeLessThanOrEqual(98);
    expect(produced.productionYear).toBe(state.year);
    expect(state.catalogueByTitleId.get(produced.id)).toBe(produced.id);
    expect(produced.id).toBe(catalogueBefore);
  });

  it('keeps the produced title a permanent in-house asset', () => {
    const state = createGame('prod-permanent');
    const player = state.stations[0]!;
    applyCommand(state, { type: 'startProduction', tier: 'mid', genre: 'comedy' });
    advance(state, (PRODUCTION_TIERS.mid.days + 1) * CELLS_PER_DAY);
    const produced = state.catalogue[state.catalogue.length - 1]!;
    expect(isMarketOffer(produced)).toBe(false);
    expect(canBroadcastLicence(state, player.id, produced)).toBe(true);
    // A year later it is still held by the station and still broadcastable.
    advance(state, 365 * CELLS_PER_DAY);
    expect(produced.heldBy).toBe(player.id);
    expect(produced.licenceExpiryDay).toBeNull();
    expect(canBroadcastLicence(state, player.id, produced)).toBe(true);
    // Rival stations cannot broadcast an in-house title of another station.
    const rival = state.stations.find((station) => !station.isPlayer)!;
    expect(canBroadcastLicence(state, rival.id, produced)).toBe(false);
  });

  it('survives the save round trip and backfills missing fields', () => {
    const state = createGame('prod-save');
    applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'news' });
    const decoded = decodeSave(encodeSave(state));
    expect(decoded.productions).toHaveLength(1);
    expect(decoded.nextProductionId).toBe(state.nextProductionId);
    expect(decoded.productions[0]!.genre).toBe('news');
    // Legacy saves lack the production fields entirely in the raw document.
    const legacy = encodeSave(state);
    delete legacy.state.productions;
    delete legacy.state.nextProductionId;
    const backfilled = decodeSave(legacy);
    expect(backfilled.productions).toEqual([]);
    expect(backfilled.nextProductionId).toBe(1);
  });

  it('emits news and reputation for a hit production', () => {
    const state = createGame('prod-hit');
    const player = state.stations[0]!;
    const reputationBefore = player.reputation;
    state.catalogue.push({
      ...state.catalogue[0]!,
      id: state.catalogue.length,
      quality: 85,
      title: 'Test-Hit',
    });
    state.catalogueByTitleId.set(state.catalogue.length - 1, state.catalogue.length - 1);
    emit(state, { type: 'productionCompleted', stationId: player.id, programmeId: state.catalogue.length - 1, day: state.day });
    expect(player.reputation).toBe(reputationBefore + 3);
    const news = state.news.find((item) => item.key === 'productionResult');
    expect(news).toBeDefined();
    expect(news!.params.title).toBe('Test-Hit');
    expect(news!.params.quality).toBe(85);
    // A below-threshold production lifts no reputation.
    state.catalogue.push({ ...state.catalogue[1]!, id: state.catalogue.length, quality: 40 });
    const repBefore = player.reputation;
    emit(state, { type: 'productionCompleted', stationId: player.id, programmeId: state.catalogue.length - 1, day: state.day });
    expect(player.reputation).toBe(repBefore);
  });

  it('is deterministic for the same seed and command sequence', () => {
    const run = () => {
      const state = createGame('prod-determinism');
      applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'serie' });
      advance(state, (PRODUCTION_TIERS.low.days + 2) * CELLS_PER_DAY);
      return snapshot(state);
    };
    expect(run()).toBe(run());
  });

  it('completeProductions is a no-op while no job is finished', () => {
    const state = createGame('prod-noop');
    // Low tier so the 250k starting cash covers the up-front cost.
    startProduction(state, state.stations[0]!, 'low', 'drama');
    const catalogueBefore = state.catalogue.length;
    completeProductions(state);
    expect(state.catalogue.length).toBe(catalogueBefore);
    expect(state.productions).toHaveLength(1);
  });
});
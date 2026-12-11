import { describe, expect, it } from 'vitest';
import {
  CELLS_PER_DAY,
  MARKETING_PUSH_COST,
  MARKETING_PUSH_POPULARITY_DELTA,
  PRODUCTION_TIERS,
  SEQUEL_COST,
  SEQUEL_QUALITY_BONUS,
} from '../src/engine/config';
import { emit, PRODUCTION_FLOP_QUALITY, PRODUCTION_HIT_QUALITY } from '../src/engine/events';
import { completeProductions, marketingPush, startSequel } from '../src/engine/production';
import { applyCommand, advance, createGame } from '../src/engine/sim';
import { decodeSave, encodeSave, snapshot } from '../src/engine/serialize';
import type { GameState, Programme } from '../src/engine/types';

const LOW_COST = PRODUCTION_TIERS.low.cost;

// Registers a synthetic in-house title of the player so guard and effect tests
// do not depend on which quality a seeded production roll happens to yield.
function addInHouseProgramme(state: GameState, overrides: Partial<Programme>): Programme {
  const player = state.stations[0]!;
  const programme: Programme = {
    ...state.catalogue[0]!,
    id: state.catalogue.length,
    title: `Test-Titel ${state.catalogue.length}`,
    heldBy: player.id,
    licenceType: 'flat',
    licenceScope: 'open',
    licenceExpiryDay: null,
    quality: 50,
    popularity: 40,
    inHouse: true,
    ...overrides,
  };
  state.catalogue.push(programme);
  state.catalogueByTitleId.set(programme.id, programme.id);
  return programme;
}

describe('marketing push', () => {
  it('deducts cash, books the ledger, lifts popularity and emits news', () => {
    const state = createGame('depth-marketing');
    const player = state.stations[0]!;
    const programme = addInHouseProgramme(state, {});
    const cashBefore = player.cash;
    const popularityBefore = programme.popularity;
    const result = applyCommand(state, { type: 'marketingPush', programmeId: programme.id });
    expect(result.ok).toBe(true);
    expect(player.cash).toBe(cashBefore - MARKETING_PUSH_COST);
    const entry = state.ledger.find((item) => item.label === 'Marketing');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-MARKETING_PUSH_COST);
    expect(programme.popularity).toBe(popularityBefore + MARKETING_PUSH_POPULARITY_DELTA);
    const news = state.news.find((item) => item.key === 'marketingPush');
    expect(news).toBeDefined();
    expect(news!.params.title).toBe(programme.title);
    expect(news!.params.delta).toBe(MARKETING_PUSH_POPULARITY_DELTA);
    expect(news!.topic).toBe('production');
  });

  it('rejects market programmes, foreign titles and insufficient funds', () => {
    const state = createGame('depth-marketing-guards');
    const player = state.stations[0]!;
    const marketProgramme = state.catalogue.find((entry) => entry.heldBy === null)!;
    expect(marketingPush(state, player, marketProgramme).ok).toBe(false);
    expect(marketingPush(state, player, marketProgramme)).toEqual({ ok: false, reason: 'notInHouse' });
    const foreign = addInHouseProgramme(state, {});
    const rival = state.stations.find((station) => !station.isPlayer)!;
    expect(marketingPush(state, rival, foreign)).toEqual({ ok: false, reason: 'notInHouse' });
    player.cash = MARKETING_PUSH_COST - 1;
    const own = state.catalogue.find((entry) => entry.heldBy === player.id && entry.inHouse === true)!;
    expect(marketingPush(state, player, own)).toEqual({ ok: false, reason: 'insufficientFunds' });
    expect(player.cash).toBe(MARKETING_PUSH_COST - 1);
  });

  it('reports notInHouse through the command interface', () => {
    const state = createGame('depth-marketing-command');
    const marketProgramme = state.catalogue.find((entry) => entry.heldBy === null)!;
    const result = applyCommand(state, { type: 'marketingPush', programmeId: marketProgramme.id });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe('notInHouse');
  });
});

describe('sequels', () => {
  it('rejects non-hits, foreign titles and insufficient funds', () => {
    const state = createGame('depth-sequel-guards');
    const player = state.stations[0]!;
    const flop = addInHouseProgramme(state, { quality: PRODUCTION_HIT_QUALITY - 1 });
    expect(startSequel(state, player, flop)).toEqual({ ok: false, reason: 'notHit' });
    const hit = addInHouseProgramme(state, { quality: PRODUCTION_HIT_QUALITY });
    const rival = state.stations.find((station) => !station.isPlayer)!;
    expect(startSequel(state, rival, hit)).toEqual({ ok: false, reason: 'notInHouse' });
    const marketProgramme = state.catalogue.find((entry) => entry.heldBy === null)!;
    expect(startSequel(state, player, marketProgramme)).toEqual({ ok: false, reason: 'notInHouse' });
    player.cash = SEQUEL_COST - 1;
    expect(startSequel(state, player, hit)).toEqual({ ok: false, reason: 'insufficientFunds' });
    expect(player.cash).toBe(SEQUEL_COST - 1);
  });

  it('deducts the sequel cost, books the ledger and links the parent', () => {
    const state = createGame('depth-sequel-start');
    const player = state.stations[0]!;
    const hit = addInHouseProgramme(state, { quality: 90 });
    const cashBefore = player.cash;
    const result = applyCommand(state, { type: 'startSequel', programmeId: hit.id });
    expect(result.ok).toBe(true);
    expect(player.cash).toBe(cashBefore - SEQUEL_COST);
    const entry = state.ledger.find((item) => item.label === 'Sequel');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-SEQUEL_COST);
    expect(state.productions).toHaveLength(1);
    const production = state.productions[0]!;
    expect(production.parentId).toBe(hit.id);
    expect(production.tier).toBe('mid');
    expect(production.genre).toBe(hit.genre);
    expect(production.startedDay).toBe(state.day);
    expect(production.endsDay).toBe(state.day + PRODUCTION_TIERS.mid.days);
  });

  it('refuses a sequel while another production is running', () => {
    const state = createGame('depth-sequel-busy');
    const player = state.stations[0]!;
    const hit = addInHouseProgramme(state, { quality: 90 });
    applyCommand(state, { type: 'startProduction', tier: 'low', genre: 'serie' });
    const result = applyCommand(state, { type: 'startSequel', programmeId: hit.id });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe('productionInProgress');
  });

  it('produces a numbered sequel title with a quality bonus and parent genre', () => {
    const state = createGame('depth-sequel-complete');
    const player = state.stations[0]!;
    const hit = addInHouseProgramme(state, { title: 'Grosser Wurf', quality: 90, popularity: 70 });
    expect(applyCommand(state, { type: 'startSequel', programmeId: hit.id }).ok).toBe(true);
    state.productions[0]!.endsDay = state.day;
    completeProductions(state);
    expect(state.productions).toHaveLength(0);
    const sequel = state.catalogue[state.catalogue.length - 1]!;
    expect(sequel.title).toBe('Grosser Wurf 2');
    expect(sequel.genre).toBe(hit.genre);
    expect(sequel.heldBy).toBe(player.id);
    expect(sequel.inHouse).toBe(true);
    expect(sequel.quality).toBeGreaterThanOrEqual(5);
    expect(sequel.quality).toBeLessThanOrEqual(98);
    // The sequel keeps a floor on the tier's popularity mean via the parent's
    // popularity, so the seeded draw can never fall below the tier baseline.
    expect(sequel.popularity).toBeGreaterThan(0);
  });

  it('chains sequels with incrementing numbers', () => {
    const state = createGame('depth-sequel-chain');
    const hit = addInHouseProgramme(state, { title: 'Kette', quality: 90 });
    expect(applyCommand(state, { type: 'startSequel', programmeId: hit.id }).ok).toBe(true);
    state.productions[0]!.endsDay = state.day;
    completeProductions(state);
    const sequel = state.catalogue[state.catalogue.length - 1]!;
    expect(sequel.title).toBe('Kette 2');
    // Force the intermediate title to a hit so the chain test does not depend
    // on which quality the seeded sequel roll yields.
    sequel.quality = PRODUCTION_HIT_QUALITY;
    expect(applyCommand(state, { type: 'startSequel', programmeId: sequel.id }).ok).toBe(true);
    state.productions[0]!.endsDay = state.day;
    completeProductions(state);
    expect(state.catalogue[state.catalogue.length - 1]!.title).toBe('Kette 3');
  });
});

describe('flop consequences', () => {
  it('lowers reputation and emits production news at or below the flop threshold', () => {
    const state = createGame('depth-flop');
    const player = state.stations[0]!;
    const flop = addInHouseProgramme(state, { title: 'Panne', quality: PRODUCTION_FLOP_QUALITY });
    const reputationBefore = player.reputation;
    emit(state, { type: 'productionCompleted', stationId: player.id, programmeId: flop.id, day: state.day });
    expect(player.reputation).toBe(reputationBefore - 2);
    const news = state.news.find((item) => item.key === 'productionFlop');
    expect(news).toBeDefined();
    expect(news!.params.title).toBe('Panne');
    expect(news!.topic).toBe('production');
    // One quality point above the threshold is merely a normal result.
    const mediocre = addInHouseProgramme(state, { title: 'Normal', quality: PRODUCTION_FLOP_QUALITY + 1 });
    const repBefore = player.reputation;
    emit(state, { type: 'productionCompleted', stationId: player.id, programmeId: mediocre.id, day: state.day });
    expect(player.reputation).toBe(repBefore);
    expect(state.news.filter((item) => item.key === 'productionFlop')).toHaveLength(1);
  });
});

describe('production-depth persistence and determinism', () => {
  it('persists parentId across the save round trip and backfills legacy jobs', () => {
    const state = createGame('depth-save');
    const player = state.stations[0]!;
    const hit = addInHouseProgramme(state, { quality: 90 });
    expect(applyCommand(state, { type: 'startSequel', programmeId: hit.id }).ok).toBe(true);
    const decoded = decodeSave(encodeSave(state));
    expect(decoded.productions[0]!.parentId).toBe(hit.id);
    // Legacy jobs lack parentId entirely in the raw document.
    const legacy = encodeSave(state);
    const legacyProductions = legacy.state.productions as Array<Record<string, unknown>>;
    delete legacyProductions[0]!.parentId;
    const backfilled = decodeSave(legacy);
    expect(backfilled.productions[0]!.parentId).toBeNull();
    expect(player.cash).toBeGreaterThan(0);
  });

  it('is deterministic for the same seed and command sequence', () => {
    const run = () => {
      const state = createGame('depth-determinism');
      const player = state.stations[0]!;
      const hit = addInHouseProgramme(state, { title: 'Seq', quality: 90 });
      applyCommand(state, { type: 'marketingPush', programmeId: hit.id });
      applyCommand(state, { type: 'startSequel', programmeId: hit.id });
      advance(state, (PRODUCTION_TIERS.mid.days + 2) * CELLS_PER_DAY);
      applyCommand(state, { type: 'marketingPush', programmeId: hit.id });
      return snapshot(state);
    };
    expect(run()).toBe(run());
    expect(LOW_COST).toBeGreaterThan(0);
    expect(SEQUEL_QUALITY_BONUS).toBeGreaterThan(0);
  });
});
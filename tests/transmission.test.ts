import { describe, expect, it } from 'vitest';
import {
  COVERAGE_PER_TOWER_LEVEL,
  MAX_CHANNELS,
  MAX_TOWER_LEVEL,
  START_CASH,
  TRANSMITTER_COST_PER_DAY,
  TRANSMITTER_COST_PER_LEVEL,
  TRANSMITTER_UPGRADE_BASE_COST,
  TRANSMITTER_UPGRADE_COST_FACTOR,
} from '../src/engine/config';
import { dailyCostsFor, transmissionUpgradeCostFor } from '../src/engine/finance';
import { runRivalTurn } from '../src/engine/rivals';
import { encodeSave, decodeSave } from '../src/engine/serialize';
import { applyCommand, createGame } from '../src/engine/sim';
import type { GameState, Station } from '../src/engine/types';

function playerOf(state: GameState): Station {
  return state.stations[0]!;
}

function expectedUpgradeCost(level: number): number {
  return Math.round(
    TRANSMITTER_UPGRADE_BASE_COST * TRANSMITTER_UPGRADE_COST_FACTOR ** (level - 1),
  );
}

describe('transmission: upgrade cost formula', () => {
  it('escalates by the configured factor, rounded to whole money', () => {
    expect(expectedUpgradeCost(1)).toBe(120_000);
    expect(expectedUpgradeCost(2)).toBe(216_000);
    expect(expectedUpgradeCost(3)).toBe(388_800);
    const station = playerOf(createGame('transmission-cost'));
    station.towerLevel = 2;
    expect(transmissionUpgradeCostFor(station)).toBe(216_000);
  });
});

describe('transmission: upgradeTransmission command', () => {
  it('raises tower level and coverage, deducts cash and logs a ledger entry', () => {
    const state = createGame('transmission-upgrade');
    const player = playerOf(state);
    const cost = transmissionUpgradeCostFor(player);
    const coverageBefore = player.coverage;
    expect(applyCommand(state, { type: 'upgradeTransmission' }).ok).toBe(true);
    expect(player.towerLevel).toBe(2);
    expect(player.coverage).toBeCloseTo(coverageBefore + COVERAGE_PER_TOWER_LEVEL, 10);
    expect(player.cash).toBe(START_CASH - cost);
    const entry = state.ledger.find((item) => item.label === 'Sendemast-Ausbau');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-cost);
    expect(entry!.stationId).toBe(player.id);
    expect(state.commandLog).toHaveLength(1);
  });

  it('rejects upgrades past the maximum tower level', () => {
    const state = createGame('transmission-max');
    const player = playerOf(state);
    player.cash = 10_000_000;
    player.towerLevel = MAX_TOWER_LEVEL;
    expect(applyCommand(state, { type: 'upgradeTransmission' })).toEqual({
      ok: false,
      reason: 'towerLimitReached',
    });
    expect(player.towerLevel).toBe(MAX_TOWER_LEVEL);
    expect(player.cash).toBe(10_000_000);
  });

  it('rejects upgrades the player cannot afford', () => {
    const state = createGame('transmission-broke');
    playerOf(state).cash = 0;
    expect(applyCommand(state, { type: 'upgradeTransmission' })).toEqual({
      ok: false,
      reason: 'insufficientFunds',
    });
  });
});

describe('transmission: daily operating costs', () => {
  it('adds a per-level premium on top of the base transmitter cost', () => {
    const state = createGame('transmission-costs');
    const player = playerOf(state);
    expect(dailyCostsFor(state, player, 0).transmitter).toBe(TRANSMITTER_COST_PER_DAY);
    player.towerLevel = 3;
    expect(dailyCostsFor(state, player, 0).transmitter).toBe(
      TRANSMITTER_COST_PER_DAY + TRANSMITTER_COST_PER_LEVEL * 2,
    );
  });
});

describe('transmission: save compatibility', () => {
  it('round-trips towerLevel through encode/decode', () => {
    const state = createGame('transmission-save');
    playerOf(state).towerLevel = 3;
    const restored = decodeSave(encodeSave(state, 'test'));
    expect(restored.stations.map((station) => station.towerLevel)).toEqual([3, 1, 1, 1]);
  });

  it('backfills towerLevel 1 for saves without the field', () => {
    const state = createGame('transmission-backfill');
    const doc = encodeSave(state, 'test');
    const raw = doc.state as { stations: Record<string, unknown>[] };
    for (const station of raw.stations) delete station.towerLevel;
    const restored = decodeSave(doc);
    expect(restored.stations.every((station) => station.towerLevel === 1)).toBe(true);
  });
});

describe('transmission: builder rivals', () => {
  it('buys channels first while below the channel limit', () => {
    const state = createGame('transmission-rival-channel');
    const builder = state.stations[3]!;
    builder.channels = 2;
    builder.cash = 5_000_000;
    runRivalTurn(state, builder);
    expect(builder.channels).toBe(MAX_CHANNELS);
    expect(builder.towerLevel).toBe(1);
  });

  it('upgrades the transmitter once channels are maxed', () => {
    const state = createGame('transmission-rival-tower');
    const builder = state.stations[3]!;
    builder.channels = MAX_CHANNELS;
    builder.cash = 5_000_000;
    const coverageBefore = builder.coverage;
    const towerCost = transmissionUpgradeCostFor(builder);
    runRivalTurn(state, builder);
    expect(builder.towerLevel).toBe(2);
    expect(builder.coverage).toBeCloseTo(coverageBefore + COVERAGE_PER_TOWER_LEVEL, 10);
    // Cash may also drop from licence purchases; at least the tower is paid.
    expect(builder.cash).toBeLessThanOrEqual(5_000_000 - towerCost);
  });

  it('stops upgrading at the maximum tower level', () => {
    const state = createGame('transmission-rival-max');
    const builder = state.stations[3]!;
    builder.channels = MAX_CHANNELS;
    builder.towerLevel = MAX_TOWER_LEVEL;
    builder.cash = 5_000_000;
    runRivalTurn(state, builder);
    expect(builder.towerLevel).toBe(MAX_TOWER_LEVEL);
  });
});
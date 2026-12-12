import { describe, expect, it } from 'vitest';
import {
  MAX_CHANNELS,
  MAX_TOWER_LEVEL,
  SATELLITE_COST,
  SATELLITE_COVERAGE,
  SATELLITE_DAILY_COST,
  START_CASH,
  TRANSMITTER_COST_PER_DAY,
} from '../src/engine/config';
import { dailyCostsFor } from '../src/engine/finance';
import { runRivalTurn } from '../src/engine/rivals';
import { encodeSave, decodeSave } from '../src/engine/serialize';
import { applyCommand, createGame } from '../src/engine/sim';
import type { GameState, Station } from '../src/engine/types';

function playerOf(state: GameState): Station {
  return state.stations[0]!;
}

describe('satellite: buySatellite command', () => {
  it('raises coverage, deducts cash and logs a ledger entry', () => {
    const state = createGame('satellite-buy');
    const player = playerOf(state);
    const coverageBefore = player.coverage;
    player.cash = START_CASH + SATELLITE_COST;
    expect(applyCommand(state, { type: 'buySatellite' }).ok).toBe(true);
    expect(player.satellite).toBe(true);
    expect(player.coverage).toBeCloseTo(coverageBefore + SATELLITE_COVERAGE, 10);
    expect(player.cash).toBe(START_CASH);
    const entry = state.ledger.find((item) => item.label === 'Satelliten-Ausrüstung');
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-SATELLITE_COST);
    expect(entry!.stationId).toBe(player.id);
    expect(state.commandLog).toHaveLength(1);
  });

  it('rejects a second purchase', () => {
    const state = createGame('satellite-twice');
    const player = playerOf(state);
    player.cash = 10_000_000;
    expect(applyCommand(state, { type: 'buySatellite' }).ok).toBe(true);
    expect(applyCommand(state, { type: 'buySatellite' })).toEqual({
      ok: false,
      reason: 'alreadyHasSatellite',
    });
    expect(player.cash).toBe(10_000_000 - SATELLITE_COST);
  });

  it('rejects a purchase the player cannot afford', () => {
    const state = createGame('satellite-broke');
    playerOf(state).cash = SATELLITE_COST - 1;
    expect(applyCommand(state, { type: 'buySatellite' })).toEqual({
      ok: false,
      reason: 'insufficientFunds',
    });
    expect(playerOf(state).satellite).toBe(false);
  });
});

describe('satellite: daily operating costs', () => {
  it('adds the uplink premium to the transmitter line', () => {
    const state = createGame('satellite-costs');
    const player = playerOf(state);
    expect(dailyCostsFor(state, player, 0).transmitter).toBe(TRANSMITTER_COST_PER_DAY);
    player.satellite = true;
    expect(dailyCostsFor(state, player, 0).transmitter).toBe(
      TRANSMITTER_COST_PER_DAY + SATELLITE_DAILY_COST,
    );
  });
});

describe('satellite: save compatibility', () => {
  it('round-trips the satellite flag through encode/decode', () => {
    const state = createGame('satellite-save');
    playerOf(state).satellite = true;
    state.stations[2]!.satellite = true;
    const restored = decodeSave(encodeSave(state, 'test'));
    expect(restored.stations.map((station) => station.satellite)).toEqual([true, false, true, false]);
  });

  it('backfills satellite false for saves without the field', () => {
    const state = createGame('satellite-backfill');
    const doc = encodeSave(state, 'test');
    const raw = doc.state as { stations: Record<string, unknown>[] };
    for (const station of raw.stations) delete station.satellite;
    const restored = decodeSave(doc);
    expect(restored.stations.every((station) => station.satellite === false)).toBe(true);
  });
});

describe('satellite: builder rivals', () => {
  it('goes satellite once channels and mast are maxed and cash allows', () => {
    const state = createGame('satellite-rival-buy');
    const builder = state.stations[3]!;
    builder.channels = MAX_CHANNELS;
    builder.towerLevel = MAX_TOWER_LEVEL;
    builder.cash = 5_000_000;
    const coverageBefore = builder.coverage;
    runRivalTurn(state, builder);
    expect(builder.satellite).toBe(true);
    expect(builder.coverage).toBeCloseTo(coverageBefore + SATELLITE_COVERAGE, 10);
    // Cash may also drop from licence purchases; at least the uplink is paid.
    expect(builder.cash).toBeLessThanOrEqual(5_000_000 - SATELLITE_COST);
  });

  it('waits behind the reserve gate when cash is tight', () => {
    const state = createGame('satellite-rival-gate');
    const builder = state.stations[3]!;
    builder.channels = MAX_CHANNELS;
    builder.towerLevel = MAX_TOWER_LEVEL;
    builder.cash = SATELLITE_COST;
    runRivalTurn(state, builder);
    expect(builder.satellite).toBe(false);
  });

  it('never buys the uplink twice', () => {
    const state = createGame('satellite-rival-once');
    const builder = state.stations[3]!;
    builder.channels = MAX_CHANNELS;
    builder.towerLevel = MAX_TOWER_LEVEL;
    builder.satellite = true;
    builder.cash = 5_000_000;
    const coverageBefore = builder.coverage;
    runRivalTurn(state, builder);
    expect(builder.satellite).toBe(true);
    expect(builder.coverage).toBe(coverageBefore);
  });
});
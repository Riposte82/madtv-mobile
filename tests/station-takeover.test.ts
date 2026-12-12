import { describe, expect, it } from 'vitest';
import {
  CELLS_PER_DAY,
  MAX_PLAYER_STATIONS,
  TAKEOVER_PREMIUM_FACTOR,
} from '../src/engine/config';
import { valuationFor, takeoverPriceFor } from '../src/engine/finance';
import { runRivalTurn } from '../src/engine/rivals';
import { encodeSave, decodeSave } from '../src/engine/serialize';
import { advance, applyCommand, createGame } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';

function playerOf(state: GameState): GameState['stations'][number] {
  return state.stations[0]!;
}

function freeProgrammeId(state: GameState): number {
  return state.catalogue.find((programme) => programme.licenceType === 'free')!.id;
}

function fillSchedule(state: GameState, stationId: number): void {
  const station = state.stations[stationId]!;
  for (const channel of Array.from({ length: station.channels }, (_, i) => i)) {
    for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
      applyCommand(state, {
        type: 'placeProgramme',
        programmeId: freeProgrammeId(state),
        channel,
        cell,
        stationId,
      });
    }
  }
}

function richTakeover(state: GameState, targetId: number): void {
  playerOf(state).cash = 50_000_000;
  const result = applyCommand(state, { type: 'acquireStation', stationId: targetId });
  expect(result.ok).toBe(true);
}

describe('station takeover: pricing', () => {
  it('charges the premium factor on top of the station valuation', () => {
    const state = createGame('takeover-price');
    const target = state.stations[1]!;
    const price = takeoverPriceFor(state, target);
    expect(price).toBe(Math.round(valuationFor(state, target) * TAKEOVER_PREMIUM_FACTOR));
    expect(TAKEOVER_PREMIUM_FACTOR).toBeGreaterThan(1);
  });

  it('allows the player to own at most two stations', () => {
    expect(MAX_PLAYER_STATIONS).toBe(2);
  });
});

describe('station takeover: acquireStation command', () => {
  it('deducts the price, transfers ownership and records ledger and news', () => {
    const state = createGame('takeover-buy');
    const player = playerOf(state);
    const target = state.stations[1]!;
    const price = takeoverPriceFor(state, target);
    player.cash = price + 1000;
    expect(applyCommand(state, { type: 'acquireStation', stationId: 1 }).ok).toBe(true);
    expect(player.cash).toBe(1000);
    expect(target.isPlayer).toBe(true);
    expect(target.style).toBeNull();
    const entry = state.ledger.find((item) => item.label === `Senderübernahme ${target.name}`);
    expect(entry).toBeDefined();
    expect(entry!.amount).toBe(-price);
    expect(entry!.stationId).toBe(player.id);
    const news = state.news.find((item) => item.key === 'stationTakeover');
    expect(news).toBeDefined();
    expect(news!.topic).toBe('rivals');
    expect(news!.params.station).toBe(target.name);
    expect(news!.params.price).toBe(price);
    expect(state.commandLog).toHaveLength(1);
  });

  it('keeps the target schedule, cash and reputation of the acquired station', () => {
    const state = createGame('takeover-keep');
    const target = state.stations[2]!;
    target.cash = 123_456;
    const scheduleBefore = JSON.parse(JSON.stringify(target.schedule));
    richTakeover(state, 2);
    expect(target.cash).toBe(123_456);
    expect(target.schedule).toEqual(scheduleBefore);
    expect(target.reputation).toBe(state.stations[2]!.reputation);
  });

  it('rejects takeover of a bankrupt station', () => {
    const state = createGame('takeover-dead');
    state.stations[1]!.alive = false;
    expect(applyCommand(state, { type: 'acquireStation', stationId: 1 })).toEqual({
      ok: false,
      reason: 'stationNotForSale',
    });
  });

  it('rejects takeover of an already-owned station', () => {
    const state = createGame('takeover-own');
    expect(applyCommand(state, { type: 'acquireStation', stationId: 0 })).toEqual({
      ok: false,
      reason: 'stationNotForSale',
    });
  });

  it('rejects a third acquisition once the ownership cap is reached', () => {
    const state = createGame('takeover-cap');
    richTakeover(state, 1);
    expect(applyCommand(state, { type: 'acquireStation', stationId: 2 })).toEqual({
      ok: false,
      reason: 'stationNotForSale',
    });
  });

  it('rejects a takeover the player cannot afford', () => {
    const state = createGame('takeover-broke');
    const price = takeoverPriceFor(state, state.stations[1]!);
    playerOf(state).cash = price - 1;
    expect(applyCommand(state, { type: 'acquireStation', stationId: 1 })).toEqual({
      ok: false,
      reason: 'insufficientFunds',
    });
    expect(state.stations[1]!.isPlayer).toBe(false);
  });

  it('rejects takeover of an unknown station id', () => {
    const state = createGame('takeover-unknown');
    expect(applyCommand(state, { type: 'acquireStation', stationId: 99 })).toEqual({
      ok: false,
      reason: 'stationNotForSale',
    });
  });
});

describe('station takeover: scheduling on the acquired station', () => {
  it('places and clears programmes on the acquired station via stationId', () => {
    const state = createGame('takeover-schedule');
    richTakeover(state, 1);
    const programmeId = freeProgrammeId(state);
    const placed = applyCommand(state, {
      type: 'placeProgramme',
      programmeId,
      channel: 0,
      cell: 10,
      stationId: 1,
    });
    expect(placed.ok).toBe(true);
    expect(state.stations[1]!.schedule[0]![10]).toBe(programmeId);
    expect(state.stations[0]!.schedule[0]![10]).toBe(-1);
    const cleared = applyCommand(state, { type: 'clearSlot', channel: 0, cell: 10, stationId: 1 });
    expect(cleared.ok).toBe(true);
    expect(state.stations[1]!.schedule[0]![10]).toBe(-1);
  });

  it('rejects placement on a rival station with stationNotOwned', () => {
    const state = createGame('takeover-not-owned');
    expect(
      applyCommand(state, {
        type: 'placeProgramme',
        programmeId: freeProgrammeId(state),
        channel: 0,
        cell: 0,
        stationId: 1,
      }),
    ).toEqual({ ok: false, reason: 'stationNotOwned' });
    expect(applyCommand(state, { type: 'clearSlot', channel: 0, cell: 0, stationId: 1 })).toEqual({
      ok: false,
      reason: 'stationNotOwned',
    });
  });

  it('rejects scheduling on an acquired station that went bankrupt again', () => {
    const state = createGame('takeover-schedule-dead');
    richTakeover(state, 1);
    state.stations[1]!.alive = false;
    expect(
      applyCommand(state, {
        type: 'placeProgramme',
        programmeId: freeProgrammeId(state),
        channel: 0,
        cell: 0,
        stationId: 1,
      }),
    ).toEqual({ ok: false, reason: 'stationNotOwned' });
  });
});

describe('station takeover: simulation interactions', () => {
  it('excludes the acquired station from the rival AI', () => {
    const state = createGame('takeover-ai-skip');
    richTakeover(state, 1);
    const target = state.stations[1]!;
    target.cash = 5_000_000;
    target.channels = 2;
    target.towerLevel = 1;
    runRivalTurn(state, target);
    expect(target.isPlayer).toBe(true);
    expect(target.cash).toBe(5_000_000);
    expect(target.towerLevel).toBe(1);
  });

  it('counts the acquired station viewership towards the player day', () => {
    const single = createGame('takeover-share-single');
    fillSchedule(single, 0);
    advance(single, CELLS_PER_DAY);
    const singleReport = single.reports[0]!;

    const doubled = createGame('takeover-share-single');
    richTakeover(doubled, 1);
    fillSchedule(doubled, 0);
    fillSchedule(doubled, 1);
    advance(doubled, CELLS_PER_DAY);
    const doubledReport = doubled.reports[0]!;

    expect(singleReport.viewers).toBeGreaterThan(0);
    // The acquired station's audience joins the player's daily numbers.
    expect(doubledReport.viewers).toBeGreaterThan(singleReport.viewers);
    expect(doubledReport.marketShare).toBeLessThanOrEqual(1);
  });

  it('runs the acquired station costs from its own cash', () => {
    const state = createGame('takeover-costs');
    richTakeover(state, 1);
    const target = state.stations[1]!;
    target.cash = 1_000_000;
    advance(state, CELLS_PER_DAY);
    expect(target.cash).toBeLessThan(1_000_000);
  });
});

describe('station takeover: save compatibility', () => {
  it('round-trips multi-station ownership through encode/decode', () => {
    const state = createGame('takeover-save');
    richTakeover(state, 1);
    const restored = decodeSave(encodeSave(state, 'test'));
    expect(restored.stations.map((station) => station.isPlayer)).toEqual([true, true, false, false]);
    expect(restored.stations[1]!.style).toBeNull();
    expect(restored.stations[2]!.style).not.toBeNull();
  });
});
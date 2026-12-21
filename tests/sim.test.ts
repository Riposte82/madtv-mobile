import { describe, expect, it } from 'vitest';
import { CELLS_PER_DAY, DEAD_AIR_PENALTY_PER_CELL, REQUIRED_CELLS_PER_DAY, START_CASH, TRANSMITTER_COST_PER_DAY } from '../src/engine/config';
import { DEAD_AIR } from '../src/engine/schedule';
import { advance, applyCommand, createGame } from '../src/engine/sim';

function freeProgrammeId(state: ReturnType<typeof createGame>): number {
  return state.catalogue.find((programme) => programme.licenceType === 'free')!.id;
}

function flatMarketProgrammeId(state: ReturnType<typeof createGame>): number {
  return state.catalogue.find((programme) => programme.licenceType === 'flat' && programme.heldBy === null)!.id;
}

describe('sim: createGame', () => {
  it('starts a deterministic four-station game', () => {
    const state = createGame('sim-start');
    expect(state.day).toBe(1);
    expect(state.cell).toBe(0);
    expect(state.year).toBe(1991);
    expect(state.stations).toHaveLength(4);
    const player = state.stations[0]!;
    expect(player.isPlayer).toBe(true);
    expect(player.cash).toBe(START_CASH);
    expect(player.channels).toBe(2);
    expect(player.alive).toBe(true);
    expect(state.stations.every((station) => station.alive)).toBe(true);
    expect(state.offers).toHaveLength(1);
    expect(state.offers[0]!.advertiser).toBe('Kiosk Komet');
    expect(state.contracts).toHaveLength(0);
  });
});

describe('sim: clock and day resolution', () => {
  it('advance resolves the day on rollover and reports the player day', () => {
    const state = createGame('sim-advance');
    advanceTicks(state, CELLS_PER_DAY - 1);
    expect(state.day).toBe(1);
    expect(state.cell).toBe(CELLS_PER_DAY - 1);
    expect(state.reports).toHaveLength(0);
    advanceTicks(state, 1);
    expect(state.day).toBe(2);
    expect(state.cell).toBe(0);
    expect(state.reports).toHaveLength(1);
    const report = state.reports[0]!;
    expect(report.day).toBe(1);
    // Empty schedule: transmitter plus dead-air penalties, no revenue.
    expect(report.costs).toBe(TRANSMITTER_COST_PER_DAY + REQUIRED_CELLS_PER_DAY * DEAD_AIR_PENALTY_PER_CELL);
    expect(report.adRevenue).toBe(0);
    expect(report.profit).toBe(-report.costs);
    expect(state.stations[0]!.cash).toBe(START_CASH - report.costs);
  });

  it('fills the offer market once the contract window opens', () => {
    const state = createGame('sim-offers');
    // Offers refresh during the day-3 resolution, so they are visible from day 4.
    advanceTicks(state, 3 * CELLS_PER_DAY);
    expect(state.day).toBe(4);
    expect(state.offers.length).toBeGreaterThan(0);
  });

  it('reports zero market share when no station has aired anything', () => {
    const state = createGame('sim-share-empty');
    advanceTicks(state, CELLS_PER_DAY);
    expect(state.reports[0]!.marketShare).toBe(0);
  });

  it('keeps the normalised player market share within [0, 1] for a busy schedule', () => {
    const state = createGame('sim-share-busy');
    // Fill both channels across the whole day; overlapping durations may
    // reject some placements, which is fine for this assertion.
    for (const channel of [0, 1]) {
      for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
        applyCommand(state, { type: 'placeProgramme', programmeId: freeProgrammeId(state), channel, cell });
      }
    }
    advanceTicks(state, CELLS_PER_DAY);
    const report = state.reports[0]!;
    expect(report.viewers).toBeGreaterThan(0);
    expect(report.marketShare).toBeGreaterThan(0);
    expect(report.marketShare).toBeLessThanOrEqual(1);
  });
});

describe('sim: commands', () => {
  it('places and clears programmes, logging successful commands', () => {
    const state = createGame('sim-place');
    const programmeId = freeProgrammeId(state);
    const placed = applyCommand(state, { type: 'placeProgramme', programmeId, channel: 0, cell: 10 });
    expect(placed.ok).toBe(true);
    expect(state.stations[0]!.schedule[0]![10]).toBe(programmeId);
    expect(state.commandLog).toHaveLength(1);
    const cleared = applyCommand(state, { type: 'clearSlot', channel: 0, cell: 10 });
    expect(cleared.ok).toBe(true);
    expect(state.stations[0]!.schedule[0]![10]).toBe(DEAD_AIR);
    expect(state.commandLog).toHaveLength(2);
  });

  it('rejects placement errors with the right reasons', () => {
    const state = createGame('sim-place-errors');
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: 999_999, channel: 0, cell: 0 })).toEqual({ ok: false, reason: 'unknownProgramme' });
    const flatId = flatMarketProgrammeId(state);
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: flatId, channel: 0, cell: 0 })).toEqual({ ok: false, reason: 'licenceNotAllowed' });
    const freeId = freeProgrammeId(state);
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: freeId, channel: 5, cell: 0 })).toEqual({ ok: false, reason: 'unknownChannel' });
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: freeId, channel: 0, cell: CELLS_PER_DAY })).toEqual({ ok: false, reason: 'cellOutOfRange' });
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: freeId, channel: 0, cell: 0 }).ok).toBe(true);
    expect(applyCommand(state, { type: 'placeProgramme', programmeId: freeId, channel: 0, cell: 0 })).toEqual({ ok: false, reason: 'slotOccupied' });
    expect(applyCommand(state, { type: 'clearSlot', channel: 0, cell: 40 })).toEqual({ ok: false, reason: 'slotEmpty' });
  });

  it('acquires licences through the market command', () => {
    const state = createGame('sim-licence');
    const flatId = flatMarketProgrammeId(state);
    const programme = state.catalogue[flatId]!;
    const before = state.stations[0]!.cash;
    expect(applyCommand(state, { type: 'acquireLicence', programmeId: flatId }).ok).toBe(true);
    expect(state.stations[0]!.cash).toBe(before - programme.licenceCost);
    expect(programme.heldBy).toBe(0);
    const freeId = freeProgrammeId(state);
    expect(applyCommand(state, { type: 'acquireLicence', programmeId: freeId })).toEqual({ ok: false, reason: 'licenceNotAllowed' });
    state.stations[0]!.cash = 0;
    const otherFlat = flatMarketProgrammeId(state);
    expect(applyCommand(state, { type: 'acquireLicence', programmeId: otherFlat })).toEqual({ ok: false, reason: 'insufficientFunds' });
  });

  it('signs contract offers after the market opens', () => {
    const state = createGame('sim-contract');
    expect(applyCommand(state, { type: 'signContract', offerId: 9999 })).toEqual({ ok: false, reason: 'unknownOffer' });
    advanceTicks(state, 3 * CELLS_PER_DAY);
    const offer = state.offers[0]!;
    expect(applyCommand(state, { type: 'signContract', offerId: offer.id }).ok).toBe(true);
    // Rivals may sign too, so scope the check to the player's contracts.
    const playerContracts = state.contracts.filter((contract) => contract.stationId === 0);
    expect(playerContracts).toHaveLength(1);
    expect(playerContracts[0]!.id).toBe(offer.id);
  });

  it('takes loans within capacity', () => {
    const state = createGame('sim-loan');
    expect(applyCommand(state, { type: 'takeLoan', amount: 0 })).toEqual({ ok: false, reason: 'loanLimitReached' });
    expect(applyCommand(state, { type: 'takeLoan', amount: 10_000_000 })).toEqual({ ok: false, reason: 'loanLimitReached' });
    expect(applyCommand(state, { type: 'takeLoan', amount: 100_000 }).ok).toBe(true);
    expect(state.loans).toHaveLength(1);
    expect(state.stations[0]!.cash).toBeGreaterThan(START_CASH);
  });

  it('buys channels up to the limit', () => {
    const state = createGame('sim-channel');
    expect(applyCommand(state, { type: 'buyChannel' }).ok).toBe(true);
    expect(state.stations[0]!.channels).toBe(3);
    expect(state.stations[0]!.schedule).toHaveLength(3);
    expect(applyCommand(state, { type: 'buyChannel' })).toEqual({ ok: false, reason: 'channelLimitReached' });
    const broke = createGame('sim-channel-broke');
    broke.stations[0]!.cash = 0;
    expect(applyCommand(broke, { type: 'buyChannel' })).toEqual({ ok: false, reason: 'insufficientFunds' });
  });
});

function advanceTicks(state: ReturnType<typeof createGame>, ticks: number): void {
  advance(state, ticks);
}
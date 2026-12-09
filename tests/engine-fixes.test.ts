import { describe, expect, it } from 'vitest';
import { BUILDING_UPGRADE_BASE_COST } from '../src/engine/config';
import { createLoan, processLoanPayments, takeLoan } from '../src/engine/finance';
import { runRivalTurn } from '../src/engine/rivals';
import { DEAD_AIR, blockAt, createEmptySchedule, placeProgramme } from '../src/engine/schedule';
import { createGame, resolveDay, applyCommand } from '../src/engine/sim';

describe('engine regression fixes', () => {
  it('loan payments only debit the owning station', () => {
    const state = createGame('regression-loan-ownership');
    const player = state.stations[0]!;
    const rival = state.stations.find((station) => !station.isPlayer && station.alive)!;
    const playerLoan = takeLoan(state, player.id, 100_000);
    expect(playerLoan).not.toBeNull();
    const rivalLoan = createLoan(state, rival.id, 50_000);
    state.loans.push(rivalLoan);
    state.day = 7;
    const cashBefore = player.cash;
    const rivalRemainingBefore = rivalLoan.remaining;
    const playerRemainingBefore = playerLoan!.remaining;
    processLoanPayments(state, player);
    expect(player.cash).toBe(cashBefore - playerLoan!.weeklyPayment);
    expect(rivalLoan.remaining).toBe(rivalRemainingBefore);
    expect(playerLoan!.remaining).toBe(playerRemainingBefore - playerLoan!.weeklyPayment);
  });

  it('loan ids stay unique after a repaid loan is removed', () => {
    const state = createGame('regression-loan-ids');
    const player = state.stations[0]!;
    const first = takeLoan(state, player.id, 100_000);
    expect(first).not.toBeNull();
    const firstId = first!.id;
    // Settle the loan fully so it is dropped from the list.
    first!.remaining = first!.weeklyPayment;
    state.day = 7;
    processLoanPayments(state, player);
    expect(state.loans).toHaveLength(0);
    const second = takeLoan(state, player.id, 80_000);
    expect(second).not.toBeNull();
    expect(second!.id).not.toBe(firstId);
    const ids = state.loans.map((loan) => loan.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('builder rival upgrade resizes the schedule to match channels', () => {
    const state = createGame('regression-rival-build');
    const builder = state.stations.find((station) => !station.isPlayer && station.alive)!;
    builder.style = 'builder';
    builder.cash = BUILDING_UPGRADE_BASE_COST * 10;
    // Remove market offers so licence buying cannot drain the reserve.
    for (const programme of state.catalogue) {
      if (programme.licenceType === 'flat' && programme.heldBy === null) {
        programme.heldBy = builder.id;
      }
    }
    const channelsBefore = builder.channels;
    runRivalTurn(state, builder);
    expect(builder.channels).toBe(channelsBefore + 1);
    expect(builder.schedule).toHaveLength(builder.channels);
    const newRow = builder.schedule[builder.channels - 1]!;
    expect(newRow.every((cell) => cell === DEAD_AIR)).toBe(true);
  });

  it('blockAt resolves blocks that start at cell 0', () => {
    const schedule = createEmptySchedule(1);
    const placed = placeProgramme(schedule, 0, 0, 7, 60);
    expect(placed.ok).toBe(true);
    const block = blockAt(schedule, 0, 1);
    expect(block).not.toBeNull();
    expect(block!.programmeId).toBe(7);
    expect(block!.startCell).toBe(0);
    expect(block!.cellCount).toBe(2);
    const blockAtStart = blockAt(schedule, 0, 0);
    expect(blockAtStart).not.toBeNull();
    expect(blockAtStart!.startCell).toBe(0);
    expect(blockAtStart!.cellCount).toBe(2);
  });

  it('clearSlot command removes a block starting at cell 0', () => {
    const state = createGame('regression-clear-slot');
    const player = state.stations[0]!;
    const free = state.catalogue.find((programme) => programme.licenceType === 'free')!;
    const placed = applyCommand(state, { type: 'placeProgramme', programmeId: free.id, channel: 0, cell: 0 });
    expect(placed.ok).toBe(true);
    const cleared = applyCommand(state, { type: 'clearSlot', channel: 0, cell: 0 });
    expect(cleared.ok).toBe(true);
    expect(player.schedule[0]![0]).toBe(DEAD_AIR);
  });

  it('expired flat licences clear the programme from the holder schedule', () => {
    const state = createGame('regression-licence-expiry');
    const player = state.stations[0]!;
    const programme = state.catalogue[0]!;
    programme.licenceType = 'flat';
    programme.licenceScope = 'year';
    programme.heldBy = player.id;
    state.day = 10;
    programme.licenceExpiryDay = 10;
    placeProgramme(player.schedule, 0, 0, programme.id, programme.durationMin);
    resolveDay(state);
    // The licence is gone; a rival may legitimately re-acquire it, the player must not hold it.
    expect(programme.heldBy).not.toBe(player.id);
    const stillScheduled = player.schedule.some((row) => row.some((cell) => cell === programme.id));
    expect(stillScheduled).toBe(false);
  });
});
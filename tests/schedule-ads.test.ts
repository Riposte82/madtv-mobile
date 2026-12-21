import { describe, expect, it } from 'vitest';
import { GENRES, SEGMENTS } from '../src/engine/config';
import { placeProgramme } from '../src/engine/schedule';
import { createGame } from '../src/engine/sim';
import { scheduleAdBlockKey, scheduleAdPlan } from '../src/engine/scheduleAds';
import type { Contract } from '../src/engine/types';

function makeContract(overrides: Partial<Contract> = {}): Contract {
  return {
    id: 1,
    advertiser: 'Test advertiser',
    category: 'Lebensmittel',
    genre: GENRES[0]!,
    segments: [SEGMENTS[0]!.id, SEGMENTS[1]!.id],
    minSegmentViewers: 1000,
    requiredBroadcasts: 5,
    broadcastsDone: 0,
    paymentKind: 'perBroadcast',
    amount: 500,
    deadlineDay: 30,
    penalty: 250,
    signedDay: 1,
    stationId: 0,
    ...overrides,
  };
}

function scheduledGame(): { state: ReturnType<typeof createGame>; player: number } {
  const state = createGame('schedule-ads');
  const player = state.stations[0]!;
  const programme = state.catalogue.find((p) => p.licenceType === 'free')!;
  for (const [channel, cell] of [
    [0, 4],
    [0, 16],
    [1, 28],
    [1, 40],
  ] as const) {
    const result = placeProgramme(player.schedule, channel, cell, programme.id, programme.durationMin);
    expect(result.ok).toBe(true);
  }
  return { state, player: player.id };
}

describe('scheduleAdPlan', () => {
  it('returns an empty plan without contracts', () => {
    const { state, player } = scheduledGame();
    const plan = scheduleAdPlan(state, player);
    expect(plan.qualifyingByBlock.size).toBe(0);
    expect(plan.blocksPerContract.size).toBe(0);
  });

  it('matches every scheduled block for a zero-threshold contract', () => {
    const { state, player } = scheduledGame();
    state.contracts.push(makeContract({ id: 7, minSegmentViewers: 0, stationId: player }));
    const plan = scheduleAdPlan(state, player);
    expect(plan.blocksPerContract.get(7)).toBe(4);
    expect(plan.qualifyingByBlock.size).toBe(4);
    for (const key of ['0:4', '0:16', '1:28', '1:40']) {
      expect(plan.qualifyingByBlock.get(key)?.map((c) => c.id)).toEqual([7]);
    }
    expect(scheduleAdBlockKey(0, 4)).toBe('0:4');
  });

  it('skips blocks when no forecast reaches the threshold', () => {
    const { state, player } = scheduledGame();
    state.contracts.push(makeContract({ id: 8, minSegmentViewers: 1_000_000_000, stationId: player }));
    const plan = scheduleAdPlan(state, player);
    expect(plan.qualifyingByBlock.size).toBe(0);
    expect(plan.blocksPerContract.size).toBe(0);
  });

  it('excludes completed, expired and foreign-station contracts', () => {
    const { state, player } = scheduledGame();
    state.contracts.push(
      makeContract({ id: 9, minSegmentViewers: 0, broadcastsDone: 5, requiredBroadcasts: 5, stationId: player }),
      makeContract({ id: 10, minSegmentViewers: 0, deadlineDay: state.day - 1, stationId: player }),
      makeContract({ id: 11, minSegmentViewers: 0, stationId: 1 }),
    );
    const plan = scheduleAdPlan(state, player);
    expect(plan.qualifyingByBlock.size).toBe(0);
    expect(plan.blocksPerContract.size).toBe(0);
  });

  it('counts per contract when several contracts qualify', () => {
    const { state, player } = scheduledGame();
    state.contracts.push(
      makeContract({ id: 12, minSegmentViewers: 0, stationId: player }),
      makeContract({ id: 13, minSegmentViewers: 0, stationId: player }),
    );
    const plan = scheduleAdPlan(state, player);
    expect(plan.blocksPerContract.get(12)).toBe(4);
    expect(plan.blocksPerContract.get(13)).toBe(4);
    const matches = plan.qualifyingByBlock.get('0:4');
    expect(matches?.map((c) => c.id)).toEqual([12, 13]);
  });

  it('is deterministic and leaves the state untouched', () => {
    const { state, player } = scheduledGame();
    state.contracts.push(makeContract({ id: 14, minSegmentViewers: 0, stationId: player }));
    const snapshot = JSON.stringify({ contracts: state.contracts, schedule: state.stations[0]!.schedule });
    const first = scheduleAdPlan(state, player);
    const second = scheduleAdPlan(state, player);
    expect(snapshot).toBe(
      JSON.stringify({ contracts: state.contracts, schedule: state.stations[0]!.schedule }),
    );
    expect([...second.blocksPerContract.entries()]).toEqual([...first.blocksPerContract.entries()]);
    expect(second.qualifyingByBlock.size).toBe(first.qualifyingByBlock.size);
  });
});
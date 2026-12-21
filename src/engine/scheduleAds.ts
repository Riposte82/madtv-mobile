import { activeContractsFor, contractQualifies } from './ads';
import { canBroadcastLicence } from './licensing';
import { forecast } from './audience';
import { blocksInSchedule } from './schedule';
import type { Contract, GameState } from './types';

// UI-side preview of how the current schedule serves the station's active ad
// contracts. Mirrors the fulfilment semantics used at day resolution: each
// airing's audience segments, summed over the contract's target segments, must
// reach minSegmentViewers. Pure — no state is modified.
export interface ScheduleAdPlan {
  // `${channel}:${startCell}` -> contracts a broadcast of that block would qualify.
  qualifyingByBlock: ReadonlyMap<string, readonly Contract[]>;
  // contractId -> number of scheduled blocks that currently qualify.
  blocksPerContract: ReadonlyMap<number, number>;
}

export function scheduleAdBlockKey(channel: number, startCell: number): string {
  return `${channel}:${startCell}`;
}

export function scheduleAdPlan(state: GameState, stationId: number, contracts = activeContractsFor(state, stationId)): ScheduleAdPlan {
  const qualifyingByBlock = new Map<string, Contract[]>();
  const blocksPerContract = new Map<number, number>();
  const station = state.stations[stationId];
  if (!station) return { qualifyingByBlock, blocksPerContract };
  // Contracts past their fulfil deadline are judged as failed at the next day
  // resolution, so they must not show up as deliverable coverage.
  const open = contracts.filter(
    (contract) =>
      contract.broadcastsDone < contract.requiredBroadcasts &&
      contract.deadlineDay >= state.day,
  );
  if (open.length === 0) return { qualifyingByBlock, blocksPerContract };
  for (const block of blocksInSchedule(station.schedule, state.catalogue)) {
    const programme = state.catalogue[block.programmeId];
    if (!programme || !canBroadcastLicence(state, stationId, programme)) continue;
    const audience = forecast(
      state,
      stationId,
      block.programmeId,
      block.channel,
      block.startCell,
    );
    const matches = open.filter((contract) => contractQualifies(contract, audience.segments));
    if (matches.length === 0) continue;
    qualifyingByBlock.set(scheduleAdBlockKey(block.channel, block.startCell), matches);
    for (const contract of matches) {
      blocksPerContract.set(contract.id, (blocksPerContract.get(contract.id) ?? 0) + 1);
    }
  }
  return { qualifyingByBlock, blocksPerContract };
}
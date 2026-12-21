import { CELLS_PER_DAY, CELL_MINUTES, REQUIRED_CELLS_PER_DAY } from './config';

type Durations = readonly { durationMin: number }[];

export const DEAD_AIR = -1;

export interface ScheduleBlock {
  programmeId: number;
  channel: number;
  startCell: number;
  cellCount: number;
}

export type PlacementError = 'unknownChannel' | 'outOfRange' | 'occupied';

export type PlacementResult = { ok: true; block: ScheduleBlock } | { ok: false; reason: PlacementError };

export function cellsForDuration(durationMin: number): number {
  return Math.max(1, Math.ceil(durationMin / CELL_MINUTES));
}

export function createEmptySchedule(channels: number): number[][] {
  const schedule: number[][] = [];
  for (let channel = 0; channel < channels; channel += 1) {
    schedule.push(new Array<number>(CELLS_PER_DAY).fill(DEAD_AIR));
  }
  return schedule;
}

export function cloneSchedule(schedule: readonly number[][]): number[][] {
  return schedule.map((row) => row.slice());
}

export function resizeSchedule(schedule: number[][], channels: number): number[][] {
  const next = createEmptySchedule(channels);
  for (let channel = 0; channel < Math.min(channels, schedule.length); channel += 1) {
    const source = schedule[channel];
    if (!source) continue;
    for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
      next[channel]![cell] = source[cell] ?? DEAD_AIR;
    }
  }
  return next;
}

export function blockAt(schedule: readonly number[][], channel: number, cell: number, catalogue?: Durations): ScheduleBlock | null {
  const row = schedule[channel];
  if (!row || !Number.isInteger(cell) || cell < 0 || cell >= row.length) return null;
  let start = findBlockStart(row, cell);
  if (start === null) return null;
  const programmeId = row[start] ?? DEAD_AIR;
  // Legacy saves store IDs per cell. Split contiguous reruns by booked duration.
  const programme = catalogue?.[programmeId];
  const length = programme ? cellsForDuration(programme.durationMin) : row.length;
  start += Math.floor((cell - start) / length) * length;
  let end = start;
  while (end + 1 < start + length && end + 1 < row.length && row[end + 1] === programmeId) end += 1;
  return { programmeId, channel, startCell: start, cellCount: end - start + 1 };
}

function findBlockStart(row: readonly number[], cell: number): number | null {
  for (let i = cell; i >= 0; i -= 1) {
    const value = row[i];
    if (value === DEAD_AIR) return null;
    if (i === 0 || row[i - 1] !== value) return i;
  }
  return null;
}

export function canPlaceAt(schedule: readonly number[][], channel: number, cell: number, cellCount: number): PlacementResult {
  const row = schedule[channel];
  if (!row) return { ok: false, reason: 'unknownChannel' };
  if (!Number.isInteger(cell) || !Number.isInteger(cellCount) || cellCount < 1 || cell < 0 || cell + cellCount > CELLS_PER_DAY) return { ok: false, reason: 'outOfRange' };
  for (let i = cell; i < cell + cellCount; i += 1) {
    if (row[i] !== DEAD_AIR) return { ok: false, reason: 'occupied' };
  }
  return { ok: true, block: { programmeId: 0, channel, startCell: cell, cellCount } };
}

export function placeProgramme(
  schedule: number[][],
  channel: number,
  cell: number,
  programmeId: number,
  durationMin: number,
): PlacementResult {
  const cellCount = cellsForDuration(durationMin);
  const check = canPlaceAt(schedule, channel, cell, cellCount);
  if (!check.ok) return check;
  const row = schedule[channel];
  if (!row) return { ok: false, reason: 'unknownChannel' };
  for (let i = cell; i < cell + cellCount; i += 1) row[i] = programmeId;
  return { ok: true, block: { programmeId, channel, startCell: cell, cellCount } };
}

export function clearRange(schedule: number[][], channel: number, startCell: number, cellCount: number): void {
  const row = schedule[channel];
  if (!row) return;
  for (let i = startCell; i < startCell + cellCount && i < CELLS_PER_DAY; i += 1) {
    if (i >= 0) row[i] = DEAD_AIR;
  }
}

export function clearSchedule(schedule: number[][]): void {
  for (const row of schedule) row.fill(DEAD_AIR);
}

// Removes every cell referencing a programme, e.g. when its licence expires.
export function clearProgramme(schedule: number[][], programmeId: number): void {
  for (const row of schedule) {
    for (let cell = 0; cell < row.length; cell += 1) {
      if (row[cell] === programmeId) row[cell] = DEAD_AIR;
    }
  }
}

export function blocksInSchedule(schedule: readonly number[][], catalogue?: Durations): ScheduleBlock[] {
  const blocks: ScheduleBlock[] = [];
  for (let channel = 0; channel < schedule.length; channel += 1) {
    const row = schedule[channel];
    if (!row) continue;
    let cell = 0;
    while (cell < row.length) {
      const value = row[cell];
      if (value === undefined || value === DEAD_AIR) {
        cell += 1;
        continue;
      }
      const programme = catalogue?.[value];
      const limit = programme ? cell + cellsForDuration(programme.durationMin) : row.length;
      let end = cell;
      while (end + 1 < limit && end + 1 < row.length && row[end + 1] === value) end += 1;
      blocks.push({ programmeId: value, channel, startCell: cell, cellCount: end - cell + 1 });
      cell = end + 1;
    }
  }
  return blocks;
}

export function liveCellsPerDay(schedule: readonly number[][]): number {
  let live = 0;
  for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
    if (hasAirtime(schedule, cell)) live += 1;
  }
  return live;
}

function hasAirtime(schedule: readonly number[][], cell: number): boolean {
  for (let channel = 0; channel < schedule.length; channel += 1) {
    const value = schedule[channel]?.[cell];
    if (value !== undefined && value !== DEAD_AIR) return true;
  }
  return false;
}

export function filledCells(schedule: readonly number[][]): number {
  let filled = 0;
  for (const row of schedule) {
    for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
      const value = row[cell];
      if (value !== undefined && value !== DEAD_AIR) filled += 1;
    }
  }
  return filled;
}

export function deadAirCells(schedule: readonly number[][]): number {
  let dead = 0;
  for (let cell = 0; cell < CELLS_PER_DAY; cell += 1) {
    if (!hasAirtime(schedule, cell)) dead += 1;
  }
  return dead;
}

export function coverageRatio(schedule: readonly number[][]): number {
  const capacity = Math.max(1, schedule.length * CELLS_PER_DAY);
  return filledCells(schedule) / capacity;
}

export function requiredCellsMet(schedule: readonly number[][]): boolean {
  return CELLS_PER_DAY - deadAirCells(schedule) >= REQUIRED_CELLS_PER_DAY;
}

export function remainingRequiredCells(schedule: readonly number[][]): number {
  return Math.max(0, REQUIRED_CELLS_PER_DAY - (CELLS_PER_DAY - deadAirCells(schedule)));
}

export function findFirstFreeSlot(schedule: readonly number[][], cellCount: number): { channel: number; cell: number } | null {
  for (let channel = 0; channel < schedule.length; channel += 1) {
    const row = schedule[channel];
    if (!row) continue;
    let cell = 0;
    while (cell < CELLS_PER_DAY) {
      let free = true;
      for (let i = cell; i < cell + cellCount; i += 1) {
        if (row[i] !== DEAD_AIR) {
          free = false;
          break;
        }
      }
      if (free) return { channel, cell };
      cell += 1;
    }
  }
  return null;
}
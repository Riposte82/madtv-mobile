import { describe, expect, it } from 'vitest';
import {
  DEAD_AIR,
  blocksInSchedule,
  canPlaceAt,
  cellsForDuration,
  clearRange,
  createEmptySchedule,
  deadAirCells,
  filledCells,
  findFirstFreeSlot,
  liveCellsPerDay,
  placeProgramme,
  requiredCellsMet,
  resizeSchedule,
} from '../src/engine/schedule';
import { CELLS_PER_DAY, REQUIRED_CELLS_PER_DAY } from '../src/engine/config';

describe('schedule', () => {
  it('creates empty schedules of the right shape', () => {
    const schedule = createEmptySchedule(3);
    expect(schedule).toHaveLength(3);
    for (const row of schedule) expect(row).toHaveLength(CELLS_PER_DAY);
    expect(deadAirCells(schedule)).toBe(CELLS_PER_DAY);
  });

  it('places programmes spanning the right number of cells', () => {
    const schedule = createEmptySchedule(2);
    expect(cellsForDuration(30)).toBe(1);
    expect(cellsForDuration(45)).toBe(2);
    expect(cellsForDuration(90)).toBe(3);
    const result = placeProgramme(schedule, 0, 10, 5, 90);
    expect(result.ok).toBe(true);
    expect(schedule[0]![10]).toBe(5);
    expect(schedule[0]![12]).toBe(5);
    expect(schedule[0]![13]).toBe(DEAD_AIR);
  });

  it('rejects overlapping and out-of-range placements', () => {
    const schedule = createEmptySchedule(1);
    placeProgramme(schedule, 0, 10, 5, 60);
    const overlap = canPlaceAt(schedule, 0, 11, 2);
    expect(overlap.ok).toBe(false);
    const outOfRange = canPlaceAt(schedule, 0, CELLS_PER_DAY - 1, 2);
    expect(outOfRange.ok).toBe(false);
    const unknownChannel = canPlaceAt(schedule, 5, 0, 1);
    expect(unknownChannel.ok).toBe(false);
  });

  it('clears whole blocks', () => {
    const schedule = createEmptySchedule(1);
    placeProgramme(schedule, 0, 4, 7, 60);
    const block = blocksInSchedule(schedule)[0];
    expect(block?.startCell).toBe(4);
    expect(block?.cellCount).toBe(2);
    clearRange(schedule, 0, block!.startCell, block!.cellCount);
    expect(filledCells(schedule)).toBe(0);
  });

  it('reports dead air and required cells', () => {
    const schedule = createEmptySchedule(1);
    expect(deadAirCells(schedule)).toBe(CELLS_PER_DAY);
    expect(requiredCellsMet(schedule)).toBe(false);
    for (let cell = 0; cell < REQUIRED_CELLS_PER_DAY; cell += 1) {
      placeProgramme(schedule, 0, cell, 1, 30);
    }
    expect(requiredCellsMet(schedule)).toBe(true);
    expect(liveCellsPerDay(schedule)).toBe(REQUIRED_CELLS_PER_DAY);
  });

  it('finds free slots', () => {
    const schedule = createEmptySchedule(2);
    placeProgramme(schedule, 0, 0, 1, 30);
    const slot = findFirstFreeSlot(schedule, 1);
    expect(slot).toEqual({ channel: 0, cell: 1 });
    // Fill the rest of channel 0 so the next free slot must be on channel 1.
    placeProgramme(schedule, 0, 1, 2, (CELLS_PER_DAY - 1) * 30);
    const next = findFirstFreeSlot(schedule, 1);
    expect(next).toEqual({ channel: 1, cell: 0 });
  });

  it('resizes schedules preserving content', () => {
    const schedule = createEmptySchedule(2);
    placeProgramme(schedule, 1, 5, 9, 30);
    const grown = resizeSchedule(schedule, 3);
    expect(grown).toHaveLength(3);
    expect(grown[1]![5]).toBe(9);
    const shrunk = resizeSchedule(schedule, 1);
    expect(shrunk).toHaveLength(1);
  });
});
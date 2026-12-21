import { describe, expect, it } from 'vitest';
import {
  advanceCell,
  cellLabel,
  dateForDay,
  daypartForCell,
  formatDayLabel,
  isWeekendDay,
  weekdayForDay,
  yearForDay,
} from '../src/engine/clock';
import { CELLS_PER_DAY } from '../src/engine/config';

describe('clock', () => {
  it('starts on Tuesday, 1 January 1991', () => {
    const date = dateForDay(1);
    expect(date.year).toBe(1991);
    expect(date.month).toBe(1);
    expect(date.dayOfMonth).toBe(1);
    expect(weekdayForDay(1)).toBe(1);
    expect(date.isWeekend).toBe(false);
  });

  it('maps weekends correctly in the first week', () => {
    // 1991-01-05 was a Saturday, 1991-01-06 a Sunday.
    expect(isWeekendDay(5)).toBe(true);
    expect(isWeekendDay(6)).toBe(true);
    expect(isWeekendDay(7)).toBe(false);
  });

  it('advances the year every 365 days', () => {
    expect(yearForDay(1)).toBe(1991);
    expect(yearForDay(365)).toBe(1991);
    expect(yearForDay(366)).toBe(1992);
  });

  it('assigns dayparts by cell', () => {
    expect(daypartForCell(14)).toBe('morning');
    expect(daypartForCell(22)).toBe('daytime');
    expect(daypartForCell(32)).toBe('primetime');
    expect(daypartForCell(42)).toBe('lateNight');
    expect(daypartForCell(0)).toBe('lateNight');
  });

  it('rolls over the day boundary at CELLS_PER_DAY', () => {
    expect(advanceCell({ day: 1, cell: CELLS_PER_DAY - 1 })).toEqual({ day: 2, cell: 0 });
    expect(advanceCell({ day: 1, cell: 5 })).toEqual({ day: 1, cell: 6 });
  });

  it('formats cell and day labels', () => {
    expect(cellLabel(0)).toBe('00:00');
    expect(cellLabel(28)).toBe('14:00');
    expect(cellLabel(47)).toBe('23:30');
    expect(cellLabel(0, 1)).toBe('00:01');
    expect(cellLabel(47, 29)).toBe('23:59');
    expect(formatDayLabel(1)).toContain('1991');
  });
});
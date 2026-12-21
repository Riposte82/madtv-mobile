import { CELLS_PER_DAY, CELL_MINUTES, DAYPART_BY_CELL, DAYPARTS, START_YEAR } from './config';
import type { DaypartId, GameState } from './types';

export const DAYS_PER_YEAR = 365;
export const DAYS_PER_WEEK = 7;

export const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
export const MONTH_LABELS_DE = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mai',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Okt',
  'Nov',
  'Dez',
] as const;

export const WEEKDAY_LABELS_DE = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const;

// 1991-01-01 was a Tuesday, i.e. index 1 when the week starts on Monday.
const EPOCH_WEEKDAY_OFFSET = 1;

export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';

export const SEASONS: readonly SeasonId[] = ['winter', 'spring', 'summer', 'autumn'] as const;

export interface CalendarDate {
  day: number;
  year: number;
  month: number;
  dayOfMonth: number;
  weekday: number;
  dayOfYear: number;
  season: SeasonId;
  isWeekend: boolean;
}

export function yearForDay(day: number): number {
  return START_YEAR + Math.floor((day - 1) / DAYS_PER_YEAR);
}

export function dayOfYearForDay(day: number): number {
  return ((day - 1) % DAYS_PER_YEAR) + 1;
}

export function weekdayForDay(day: number): number {
  return (day - 1 + EPOCH_WEEKDAY_OFFSET) % DAYS_PER_WEEK;
}

export function weekForDay(day: number): number {
  return Math.floor((day - 1) / DAYS_PER_WEEK);
}

export function isWeekendDay(day: number): boolean {
  const weekday = weekdayForDay(day);
  return weekday === 5 || weekday === 6;
}

export function seasonForDayOfYear(dayOfYear: number): SeasonId {
  if (dayOfYear <= 59 || dayOfYear > 334) return 'winter';
  if (dayOfYear <= 150) return 'spring';
  if (dayOfYear <= 242) return 'summer';
  return 'autumn';
}

export function dateForDay(day: number): CalendarDate {
  const dayOfYear = dayOfYearForDay(day);
  let month = 1;
  let remaining = dayOfYear;
  for (let i = 0; i < MONTH_LENGTHS.length; i += 1) {
    const length = MONTH_LENGTHS[i] as number;
    if (remaining <= length) {
      month = i + 1;
      break;
    }
    remaining -= length;
    month = i + 2;
  }
  const weekday = weekdayForDay(day);
  return {
    day,
    year: yearForDay(day),
    month,
    dayOfMonth: remaining,
    weekday,
    dayOfYear,
    season: seasonForDayOfYear(dayOfYear),
    isWeekend: weekday === 5 || weekday === 6,
  };
}

export function formatDayLabel(day: number): string {
  const date = dateForDay(day);
  const weekday = WEEKDAY_LABELS_DE[weekdayForDay(day)] ?? '';
  const month = MONTH_LABELS_DE[date.month - 1] ?? '';
  return `${weekday}, ${date.dayOfMonth}. ${month} ${date.year}`;
}

export function formatShortDayLabel(day: number): string {
  const date = dateForDay(day);
  const month = MONTH_LABELS_DE[date.month - 1] ?? '';
  return `${date.dayOfMonth}. ${month}`;
}

export function cellToMinutes(cell: number): number {
  return cell * CELL_MINUTES;
}

export function cellLabel(cell: number, minuteInCell = 0): string {
  const minutes = cellToMinutes(cell) + minuteInCell;
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** All live game clocks use the same minute-accurate label. Schedule labels stay on cell boundaries. */
export function gameClockLabel(state: Pick<GameState, 'cell' | 'minuteInCell'>): string {
  return cellLabel(state.cell, state.minuteInCell);
}

export function cellRangeLabel(cell: number): string {
  return `${cellLabel(cell)}-${cellLabel(cell + 1)}`;
}

export function daypartForCell(cell: number): DaypartId {
  const safe = Math.max(0, Math.min(CELLS_PER_DAY - 1, cell));
  return DAYPART_BY_CELL[safe] ?? 'lateNight';
}

export function daypartLabelDe(daypart: DaypartId): string {
  const def = DAYPARTS.find((entry) => entry.id === daypart);
  return def?.labelDe ?? daypart;
}

export function daypartsOverlap(daypart: DaypartId, firstCell: number, cellCount: number): boolean {
  const def = DAYPARTS.find((entry) => entry.id === daypart);
  if (!def) return false;
  const last = firstCell + cellCount - 1;
  return firstCell <= def.firstCell + def.cellCount - 1 && last >= def.firstCell;
}

export interface DayBoundary {
  day: number;
  cell: number;
}

export function advanceCell(current: DayBoundary): DayBoundary {
  const nextCell = current.cell + 1;
  if (nextCell >= CELLS_PER_DAY) return { day: current.day + 1, cell: 0 };
  return { day: current.day, cell: nextCell };
}
import { describe, expect, it } from 'vitest';
import { formatDate, formatDateShort } from '../src/ui/i18n';
import { de } from '../src/ui/i18n/de';
import { en } from '../src/ui/i18n/en';

describe('locale key parity', () => {
  it('covers every German key in English and vice versa', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
  });

  it('has no empty translations', () => {
    for (const [key, value] of Object.entries(de)) {
      expect(value.length, `de.${key}`).toBeGreaterThan(0);
    }
    for (const [key, value] of Object.entries(en)) {
      expect(value.length, `en.${key}`).toBeGreaterThan(0);
    }
  });
});

describe('formatDate', () => {
  it('formats the epoch day with weekday and month names', () => {
    expect(formatDate(1, 'de')).toBe('Dienstag, 1. Januar 1991');
    expect(formatDate(1, 'en')).toBe('Tuesday, January 1, 1991');
  });

  it('formats consecutive days with the correct weekday and month', () => {
    expect(formatDate(2, 'de')).toBe('Mittwoch, 2. Januar 1991');
    expect(formatDate(2, 'en')).toBe('Wednesday, January 2, 1991');
  });

  it('rolls over into February after 31 days', () => {
    expect(formatDate(32, 'de')).toBe('Freitag, 1. Februar 1991');
    expect(formatDate(32, 'en')).toBe('Friday, February 1, 1991');
  });

  it('advances the year after 365 days', () => {
    expect(formatDate(366, 'de')).toBe('Mittwoch, 1. Januar 1992');
    expect(formatDate(366, 'en')).toBe('Wednesday, January 1, 1992');
  });
});

describe('formatDateShort', () => {
  it('formats the epoch day as D.M.YY', () => {
    expect(formatDateShort(1, 'de')).toBe('1.1.91');
  });

  it('uses the correct month index across a rollover', () => {
    expect(formatDateShort(32, 'de')).toBe('1.2.91');
    expect(formatDateShort(366, 'de')).toBe('1.1.92');
  });
});
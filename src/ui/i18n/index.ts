import { dateForDay } from '../../engine/clock';
import { de } from './de';
import { en } from './en';

export type Lang = 'de' | 'en';

export type TranslateParams = Record<string, string | number>;

const dictionaries: Record<Lang, Record<string, string>> = { de, en };

const MONTHS: Record<Lang, string[]> = {
  de: [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
};

const WEEKDAYS: Record<Lang, string[]> = {
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export type Translate = (key: string, params?: TranslateParams) => string;

export function translate(lang: Lang, key: string, params?: TranslateParams): string {
  let text = dictionaries[lang][key] ?? de[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function formatDate(day: number, lang: Lang): string {
  const date = dateForDay(day);
  return `${WEEKDAYS[lang][date.weekday]}, ${date.dayOfMonth}. ${MONTHS[lang][date.month]} ${date.year}`;
}

export function formatDateShort(day: number, lang: Lang): string {
  const date = dateForDay(day);
  return `${date.dayOfMonth}.${date.month + 1}.${String(date.year).slice(2)}`;
}

export function monthLabels(lang: Lang): string[] {
  return MONTHS[lang];
}
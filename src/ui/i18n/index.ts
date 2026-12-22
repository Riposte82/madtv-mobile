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

// Monday-first to match the engine's weekday index (0 = Montag).
const WEEKDAYS: Record<Lang, string[]> = {
  de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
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
  const month = MONTHS[lang][date.month - 1] ?? '';
  if (lang === 'en') {
    return `${WEEKDAYS.en[date.weekday]}, ${month} ${date.dayOfMonth}, ${date.year}`;
  }
  return `${WEEKDAYS.de[date.weekday]}, ${date.dayOfMonth}. ${month} ${date.year}`;
}

export function formatDateShort(day: number, lang: Lang): string {
  const date = dateForDay(day);
  if (lang === 'en') return `${date.dayOfMonth} ${MONTHS.en[date.month - 1]!.slice(0, 3)} ${String(date.year).slice(2)}`;
  return `${date.dayOfMonth}.${date.month}.${String(date.year).slice(2)}`;
}

export function monthLabels(lang: Lang): string[] {
  return MONTHS[lang];
}

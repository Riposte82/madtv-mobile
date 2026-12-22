import { useGame } from '../app/GameProvider';
import { content } from './i18n/content';

function numbers(locale: string) {
  return {
    formatMoney: new Intl.NumberFormat(locale, {
      style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
    }).format,
    formatNumber: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format,
    formatViewers: new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format,
    formatPercent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format,
  };
}

const display = {
  en: { ...numbers('en-GB'), ...content.en },
  de: { ...numbers('de-DE'), ...content.de },
};

export function useDisplay() {
  const { lang } = useGame();
  return display[lang];
}

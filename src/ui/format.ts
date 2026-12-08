// Locale-aware display formatting. UI-side only; the engine keeps raw numbers.
const money = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

const compact = new Intl.NumberFormat('de-DE', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatMoney(value: number): string {
  return money.format(value);
}

export function formatNumber(value: number): string {
  return number.format(value);
}

export function formatViewers(value: number): string {
  return compact.format(value);
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)} %`;
}
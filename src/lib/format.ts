import { format as formatWith } from 'date-fns';
import { fr as frLocale } from 'date-fns/locale';
import { getLanguage } from './i18n';

export const CURRENCIES: Record<string, { label: string; symbol: string; decimals: number }> = {
  XOF: { label: 'CFA franc (FCFA)', symbol: 'FCFA', decimals: 0 },
  AOA: { label: 'Kwanza (Kz)', symbol: 'Kz', decimals: 0 },
  EUR: { label: 'Euro (€)', symbol: '€', decimals: 2 },
  USD: { label: 'US dollar ($)', symbol: '$', decimals: 2 },
};

let currency = 'XOF';
export function setCurrency(code: string) {
  currency = code in CURRENCIES ? code : 'XOF';
}
export const currencySymbol = () => CURRENCIES[currency].symbol;
/** How many decimals the shop's money has: none in francs and kwanzas. */
export const currencyDecimals = () => CURRENCIES[currency].decimals;

export function formatNumber(value: number, decimals = 0, always = 0): string {
  return new Intl.NumberFormat(getLanguage() === 'fr' ? 'fr-FR' : 'en-US', {
    minimumFractionDigits: always,
    maximumFractionDigits: decimals,
  })
    .format(value)
    .replace(/[\u202f\u00a0]/g, '\u00a0')
    .replace('-', '\u2212');
}

/** "12 500" or "12,50", for tables where the currency is in the title. In francs only a unit price can have decimals. */
export const amount = (value: number | string) => formatNumber(Number(value), 2, currencyDecimals());

/** "12500" typed in a field, shown as "12 500". */
export function groupDigits(digits: string): string {
  if (!digits || digits.endsWith('.')) return digits;
  return formatNumber(Number(digits), 3);
}

/** "12 500 FCFA". Supabase returns NUMERIC columns as numbers or strings, so both are accepted. */
export function money(value: number | string | null | undefined): string {
  const { symbol, decimals } = CURRENCIES[currency];
  return `${formatNumber(Number(value ?? 0), decimals, decimals)}\u00a0${symbol}`;
}

/** "1,2 M FCFA", for tight spaces. */
export function shortMoney(value: number): string {
  const symbol = currencySymbol();
  if (Math.abs(value) >= 1_000_000) return `${formatNumber(value / 1_000_000, 1)}\u00a0M\u00a0${symbol}`;
  if (Math.abs(value) >= 10_000) return `${formatNumber(value / 1000)}\u00a0k\u00a0${symbol}`;
  return money(value);
}

/** The day comes before the month in both languages. */
const DAY_FIRST: Record<string, string> = {
  'MMM d': 'd MMM',
  'MMM d, yyyy': 'd MMM yyyy',
  'MMMM d, yyyy': 'd MMMM yyyy',
  'MMM d, HH:mm': 'd MMM, HH:mm',
};

export function format(date: Date, pattern: string): string {
  return formatWith(date, DAY_FIRST[pattern] ?? pattern, getLanguage() === 'fr' ? { locale: frLocale } : undefined);
}

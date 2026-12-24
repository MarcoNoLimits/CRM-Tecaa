import { startOfMonth, startOfWeek } from 'date-fns';
import type { ShopReport } from '../types/schema';
import { dayKey, shortDate } from './dates';
import { METHOD_NAMES } from './documents';
import { type Cell, toCsv } from './export-csv';
import { currencySymbol, money } from './format';
import { t } from './i18n';

export type Period = 'day' | 'week' | 'month';

/** From the first day of the period to today. Weeks start on Monday. */
export function periodRange(period: Period, now = new Date()) {
  const start = { day: now, week: startOfWeek(now, { weekStartsOn: 1 }), month: startOfMonth(now) }[period];
  return { from: dayKey(start), to: dayKey(now) };
}

/** "24 déc." or "21 déc. - 24 déc." */
export const rangeText = (from: string, to: string) => (from === to ? shortDate(to) : `${shortDate(from)} - ${shortDate(to)}`);

export const methodName = (method: ShopReport['methods'][number]['method']) => t(method === 'credit' ? 'On credit' : METHOD_NAMES[method]);

export function cashDifference(difference: number): { tone: 'success' | 'warning'; text: string } {
  if (difference === 0) return { tone: 'success', text: t('The till is right') };
  const amount = money(Math.abs(difference));
  return { tone: 'warning', text: difference < 0 ? t('{amount} missing', { amount }) : t('{amount} too much', { amount }) };
}

/** A preview while someone types. The closing that is saved is worked out by the database. */
export const expectedCash = (opening: number, cashSales: number, takenOut: number) => cents(opening + cashSales - takenOut);
export const cents = (value: number) => Math.round(value * 100) / 100;

export function reportFile(report: ShopReport, from: string, to: string, shop: string): File {
  const currency = currencySymbol();
  const rows: Cell[][] = [
    [shop],
    [t('From'), from],
    [t('To'), to],
    [],
    [`${t('Sold')} (${currency})`, Number(report.sold)],
    [t('Number of sales'), Number(report.sales)],
    [`${t('Profit')} (${currency})`, Number(report.profit)],
    [],
    [t('Product'), t('Reference'), t('Quantity'), `${t('Sold')} (${currency})`, `${t('Profit')} (${currency})`],
    ...report.products.map((p) => [p.name, p.reference, Number(p.quantity), Number(p.total), Number(p.profit)]),
    [],
    [t('Payment method'), `${t('Total')} (${currency})`],
    ...report.methods.map((m) => [methodName(m.method), Number(m.total)]),
  ];
  const days = from === to ? to : `${from}-${to}`;
  return new File([toCsv(rows)], `${t('Report')}-${days}.csv`, { type: 'text/csv;charset=utf-8' });
}

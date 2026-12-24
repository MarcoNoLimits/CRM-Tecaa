import { parseISO, startOfWeek } from 'date-fns';
import type { Bar } from '../ui/bar-chart';
import { longDate, relativeDay } from '../../lib/dates';
import { format, money } from '../../lib/format';
import { getLanguage, t } from '../../lib/i18n';
import type { ShopSummary } from '../../types/schema';

export type Period = 'week' | 'month';
type Day = ShopSummary['days'][number];

/** How many days, today included, the period covers. */
export const daysIn = (period: Period, today = new Date()) => (period === 'week' ? 7 : today.getDate());

/** "24" or "24 décembre", and "1er" in French. */
const dayText = (day: string, withMonth: boolean) =>
  format(parseISO(day), withMonth ? 'd MMMM' : 'd').replace(/^1(?!\d)/, getLanguage() === 'fr' ? '1er' : '1');

/** "Du 18 au 24 décembre", or the day itself when there is only one. */
export function rangeText(from: string, to: string): string {
  if (from === to) return longDate(from);
  return t('From {from} to {to}', { from: dayText(from, from.slice(0, 7) !== to.slice(0, 7)), to: dayText(to, true) });
}

function bar(label: string, period: string, days: Day[]): Bar {
  const value = days.reduce((sum, day) => sum + Number(day.total), 0);
  const count = days.reduce((sum, day) => sum + Number(day.sales), 0);
  return { label, value, detail: t('{period}: {amount}, {count} sale|{period}: {amount}, {count} sales', { period, amount: money(value), count }) };
}

/** Under the last bar: the French word is too wide for a phone. */
const shortToday = () => (getLanguage() === 'fr' ? 'Auj.' : 'Today');
const todaySoFar = () => t('Today, so far');

/** One bar per day. The last day given is today. */
export function dayBars(days: Day[]): Bar[] {
  return days.map((day, i) => {
    if (i === days.length - 1) return bar(shortToday(), todaySoFar(), [day]);
    const short = format(parseISO(day.day), 'EEE');
    const isYesterday = i === days.length - 2;
    return bar(short.charAt(0).toUpperCase() + short.slice(1), isYesterday ? relativeDay(day.day) : longDate(day.day), [day]);
  });
}

/** One bar per week, Monday to Sunday, of the days given. The last day given is today. */
export function weekBars(days: Day[]): Bar[] {
  const weeks = new Map<number, Day[]>();
  for (const day of days) {
    const monday = startOfWeek(parseISO(day.day), { weekStartsOn: 1 }).getTime();
    weeks.set(monday, [...(weeks.get(monday) ?? []), day]);
  }
  return [...weeks.values()].map((week, i) => {
    const from = week[0].day;
    const to = week[week.length - 1].day;
    const label = from === to ? dayText(from, false) : t('{from} to {to}', { from: dayText(from, false), to: dayText(to, false) });
    if (i < weeks.size - 1) return bar(label, rangeText(from, to), week);
    return bar(label, from === to ? todaySoFar() : t('From {from} to today', { from: dayText(from, true) }), week);
  });
}

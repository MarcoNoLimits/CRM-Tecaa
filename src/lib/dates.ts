import { differenceInCalendarDays, parseISO } from 'date-fns';
import { format } from './format';
import { getLanguage, t } from './i18n';

/** '2026-12-24' in the shop's own time zone, the form SQL dates have. */
export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Accepts a timestamp, a Date, or a day such as '2026-12-24', which is read as local. */
const toDate = (value: string | Date) => (typeof value === 'string' ? parseISO(value) : value);

/** "24 déc.", with the year only when it is another one. */
export function shortDate(value: string | Date): string {
  const date = toDate(value);
  const text = format(date, date.getFullYear() === new Date().getFullYear() ? 'MMM d' : 'MMM d, yyyy');
  return getLanguage() === 'fr' ? text.replace(/^1 /, '1er ').replace(/ /g, '\u00a0') : text;
}

/** "Jeudi 24 décembre" */
export function longDate(value: string | Date = new Date()): string {
  const text = format(toDate(value), 'EEEE d MMMM').replace(/ 1 /, getLanguage() === 'fr' ? ' 1er ' : ' 1 ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Aujourd’hui", "Hier", then "24 déc." */
export function relativeDay(value: string | Date): string {
  const days = differenceInCalendarDays(new Date(), toDate(value));
  return days === 0 ? t('Today') : days === 1 ? t('Yesterday') : shortDate(value);
}

/** "14:05" */
export const timeOf = (value: string | Date) => format(toDate(value), 'HH:mm');

export const daysLate = (dueDate: string, now = new Date()) => differenceInCalendarDays(now, toDate(dueDate));

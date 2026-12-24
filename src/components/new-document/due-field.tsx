import { addDays } from 'date-fns';
import { dayKey, shortDate } from '../../lib/dates';
import { t } from '../../lib/i18n';
import { Field, Input, NativeSelect } from '../ui';

/** A number of days, or a chosen date such as '2026-12-24'. */
export type Due = number | string;
export const dueDate = (due: Due) => (typeof due === 'number' ? dayKey(addDays(new Date(), due)) : due);

/** When an invoice must be paid, or until when a quote is valid. */
export function DueField({ validity, value, onChange }: { validity: boolean; value: Due; onChange: (due: Due) => void }) {
  const days = [...new Set([...(validity ? [] : [0]), 7, 15, 30, ...(typeof value === 'number' ? [value] : [])])].sort((a, b) => a - b);
  const date = dueDate(value);
  const until = date && (validity ? t('Valid until {date}', { date: shortDate(date) }) : t('Due {date}', { date: shortDate(date) }));
  return (
    <div className="flex flex-col gap-2">
      <Field label={validity ? t('Valid for') : t('Payment delay')} hint={typeof value === 'number' && value > 0 && until}>
        <NativeSelect value={typeof value === 'number' ? value : 'date'} onChange={(e) => onChange(e.target.value === 'date' ? date : Number(e.target.value))}>
          {days.map((count) => (
            <option key={count} value={count}>
              {count === 0 ? t('Today') : t('{count} day|{count} days', { count })}
            </option>
          ))}
          <option value="date">{t('Choose a date')}</option>
        </NativeSelect>
      </Field>
      {typeof value === 'string' && (
        <Field label={validity ? t('Valid until') : t('Pay before')} quiet error={!value && t('Choose a date')}>
          <Input type="date" min={dayKey()} value={value} onChange={(e) => onChange(e.target.value)} />
        </Field>
      )}
    </div>
  );
}

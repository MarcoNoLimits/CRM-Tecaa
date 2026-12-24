import { useQueryClient } from '@tanstack/react-query';
import { subDays } from 'date-fns';
import { useEffect, useId, useRef, useState } from 'react';
import { useCashDay, useCloseDay } from '../../hooks/use-shop';
import { dayKey, longDate, shortDate, timeOf } from '../../lib/dates';
import { currencyDecimals, money } from '../../lib/format';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { cashDifference, cents, expectedCash } from '../../lib/reports';
import { cn } from '../../lib/utils';
import type { CashDay, DayClosing } from '../../types/schema';
import { AmountInput } from '../shop/amount-input';
import { Button, Field, Message, NumberInput, Skeleton } from '../ui';

/** Counting the till at the end of the day, or of yesterday when that was forgotten. */
export function CloseDay() {
  const today = dayKey();
  const yesterday = dayKey(subDays(new Date(), 1));
  const [day, setDay] = useState(today);
  const [changed, setChanged] = useState(false);
  const open = (next: string) => {
    setDay(next);
    setChanged(true);
  };
  const before = useCashDay(yesterday).data;
  const forgotten = day !== yesterday && before && !before.closing && Number(before.cash_sales) !== 0;
  return (
    <>
      <DayPanel key={day} day={day} isToday={day === today} focusTitle={changed} />
      {forgotten && (
        <div className="border-t pt-4 print:hidden">
          <p className="type-small text-text-tertiary">{t('Yesterday was not closed.')}</p>
          <Button variant="ghost" className="-mx-5 text-left" onClick={() => open(yesterday)}>
            {t('Close yesterday')}
          </Button>
        </div>
      )}
      {day !== today && (
        <Button variant="ghost" onClick={() => open(today)}>
          {t('Back to today')}
        </Button>
      )}
    </>
  );
}

function DayPanel({ day, isToday, focusTitle }: { day: string; isToday: boolean; focusTitle: boolean }) {
  const cash = useCashDay(day);
  // Kept here because the form is gone by the time its closing is saved and read back.
  const closeDay = useCloseDay();
  const queryClient = useQueryClient();
  const title = useRef<HTMLHeadingElement>(null);
  // The button that changed the day is gone.
  useEffect(() => {
    if (focusTitle) title.current?.focus();
  }, [focusTitle]);
  const [again, setAgain] = useState(false);
  const closing = again ? null : cash.data?.closing;

  const show = (counting: boolean) => {
    setAgain(counting);
    title.current?.focus();
  };
  const close = (amounts: Amounts) =>
    closeDay.mutate(
      { p_day: day, ...amounts },
      {
        onSuccess: (saved) => {
          queryClient.setQueryData<CashDay>(['cash_day', day], (old) => old && { ...old, closing: saved });
          show(false);
        },
      },
    );

  return (
    <>
      <div>
        <h2 ref={title} tabIndex={-1} className="type-title outline-none">
          {closing ? t('Day closed') : t('Close the day')}
        </h2>
        {!isToday && <p className="type-small text-text-tertiary">{longDate(day)}</p>}
      </div>
      {cash.isPending && <Skeleton className="h-64" />}
      {cash.isError && !cash.data && (
        <>
          <Message tone="error">{t('Couldn\'t load the cash. Check your connection.')}</Message>
          <Button variant="secondary" onClick={() => cash.refetch()}>
            {t('Try again')}
          </Button>
        </>
      )}
      {cash.data &&
        (closing ? (
          <Closed closing={closing} cashNow={Number(cash.data.cash_sales)} isToday={isToday} onAgain={() => show(true)} />
        ) : (
          <CountForm isToday={isToday} cash={cash.data} isSaving={closeDay.isPending} error={closeDay.error} onClose={close} />
        ))}
    </>
  );
}

const openingLabel = (isToday: boolean) => (isToday ? t('In the till this morning') : t('In the till that morning'));

function Row({ label, value, total }: { label: string; value: number; total?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4', total && 'border-t border-text-primary pt-2 font-semibold')}>
      <dt>{label}</dt>
      <dd className="type-mono">{money(value)}</dd>
    </div>
  );
}

function Closed({ closing, cashNow, isToday, onAgain }: { closing: DayClosing; cashNow: number; isToday: boolean; onAgain: () => void }) {
  const result = cashDifference(Number(closing.difference));
  const time = timeOf(closing.created_at);
  const sameDay = dayKey(new Date(closing.created_at)) === closing.day;
  return (
    <>
      <dl className="flex flex-col gap-2">
        <Row label={openingLabel(isToday)} value={Number(closing.opening)} />
        <Row label={t('Cash sales')} value={Number(closing.cash_sales)} />
        <Row label={t('Taken out of the till')} value={0 - Number(closing.taken_out)} />
        <Row label={t('You should have')} value={Number(closing.expected)} total />
        <Row label={t('You counted')} value={Number(closing.counted)} />
      </dl>
      <Message tone={result.tone}>{result.text}</Message>
      {cashNow !== Number(closing.cash_sales) && <p>{t('The cash changed since you closed. Count again.')}</p>}
      <p className="type-small text-text-tertiary">
        {sameDay ? t('Closed at {time}', { time }) : t('Closed on {date} at {time}', { date: shortDate(closing.created_at), time })}
      </p>
      <Button variant="secondary" className="print:hidden" onClick={onAgain}>
        {t('Count again')}
      </Button>
    </>
  );
}

/** An amount the form starts from. Zero stays empty, so typing does not begin after a 0. */
const start = (value: number | null | undefined) => (Number(value ?? 0) ? String(Number(value)) : '');

interface Amounts {
  p_opening: number;
  p_taken_out: number;
  p_counted: number;
}

interface CountFormProps {
  isToday: boolean;
  cash: CashDay;
  isSaving: boolean;
  error: Error | null;
  onClose: (amounts: Amounts) => void;
}

function CountForm({ isToday, cash, isSaving, error, onClose }: CountFormProps) {
  // Until it is changed by hand, the opening follows the last count.
  const [typedOpening, setOpening] = useState<string | null>(null);
  const [takenOut, setTakenOut] = useState(start(cash.closing?.taken_out));
  const [counted, setCounted] = useState('');
  const [missing, setMissing] = useState(false);

  const opening = typedOpening ?? start(cash.closing ? cash.closing.opening : cash.last_counted);
  const isCounted = counted !== '' && !Number.isNaN(Number(counted));
  const expected = expectedCash(Number(opening) || 0, Number(cash.cash_sales), Number(takenOut) || 0);
  const result = cashDifference(cents(Number(counted) - expected));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setMissing(!isCounted);
    if (isCounted) onClose({ p_opening: Number(opening) || 0, p_taken_out: Number(takenOut) || 0, p_counted: Number(counted) });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <AmountRow label={openingLabel(isToday)} value={opening} onChange={setOpening} />
        <dl>
          <Row label={t('Cash sales')} value={Number(cash.cash_sales)} />
        </dl>
        <p className="type-small -mt-2 text-text-tertiary">{t('All the cash received that day, minus refunds.')}</p>
        <AmountRow label={t('Taken out of the till')} value={takenOut} onChange={setTakenOut} />
        <dl>
          <Row label={t('You should have')} value={expected} total />
        </dl>
      </div>
      <Field
        label={t('You counted')}
        error={missing && !isCounted && t('Count the cash and type the amount.')}
        hint={!isToday && t('Don\'t count today\'s sales.')}
      >
        <AmountInput decimals={currencyDecimals()} value={counted} onChange={setCounted} />
      </Field>
      {isCounted && <Message tone={result.tone}>{result.text}</Message>}
      {error && <Message tone="error">{errorText(error)}</Message>}
      <Button type="submit" isLoading={isSaving}>
        {t('Close the day')}
      </Button>
    </form>
  );
}

function AmountRow({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0">
        {label}
      </label>
      <NumberInput
        id={id}
        decimals={currencyDecimals()}
        className="w-[108px] shrink-0 px-2 text-right"
        placeholder="0"
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

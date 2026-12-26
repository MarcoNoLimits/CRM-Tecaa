import { addDays } from 'date-fns';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWide } from '../../hooks/use-phone';
import { useOrg } from '../../hooks/use-shop';
import type { Sale } from '../../lib/cart';
import { cashAmounts } from '../../lib/cash-amounts';
import { shortDate } from '../../lib/dates';
import { resendText } from '../../lib/error-text';
import { amount, currencyDecimals, formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { errors } from '../../lib/locales/fr/errors';
import { useCustomerAccount } from '../new-document/use-customer-account';
import { AmountInput } from '../shop/amount-input';
import { CustomerDebt } from '../shop/customer-debt';
import { CustomerPicker } from '../shop/customer-picker';
import { PaymentMethods } from '../shop/payment-methods';
import { alreadySaved, SaveError } from '../shop/save-error';
import { AmountUnitInput, Button, Field, Message, Segmented } from '../ui';
import { BigAmount } from './big-amount';
import type { CurrentSale } from './use-sale';

interface SalePanelProps {
  current: CurrentSale;
  onCharge: () => void;
  onQuote: () => void;
  onHold: () => void;
  /** The form for a new customer, which must be finished before the sale. */
  onAdding: (open: boolean) => void;
  unfinished: boolean;
}

/** Who buys, how much, and how it is paid. In a box of limited height only the middle scrolls: the total, what the payment comes to and the button stay. */
export function SalePanel({ current, onCharge, onQuote, onHold, onAdding, unfinished }: SalePanelProps) {
  const { sale } = current;
  const empty = current.lines.length === 0;
  return (
    // On a very low screen, or one that is zoomed in, everything scrolls together.
    <div className="flex min-h-0 flex-1 flex-col [@media(max-height:520px)]:overflow-y-auto">
      {/* A field reached with the keyboard must not hide under the total. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-4 sm:px-6 lg:max-[1199px]:px-4 lg:scroll-pt-28 scroll-pb-4 [&>*]:shrink-0 [@media(max-height:520px)]:flex-none [@media(max-height:520px)]:overflow-visible">
        {current.error && <SaleError error={current.error} sale={sale} onOpen={current.empty} />}
        <CustomerPart current={current} onAdding={onAdding} unfinished={unfinished} />
        {/* What was opened for one sale is closed for the next one. */}
        <TotalPart key={`total ${sale.id}`} current={current} />
        <PaymentPart key={`payment ${sale.id}`} current={current} />
      </div>
      <div className="flex shrink-0 flex-col gap-3 border-t px-4 pb-2 pt-4 sm:px-6 lg:max-[1199px]:px-4">
        {current.offline && <Message tone="warning">{t('No connection. The sale will be saved as soon as it is back.')}</Message>}
        {!current.error && <Outcome current={current} />}
        <ChargeButton current={current} onCharge={onCharge} />
        {!empty && (
          <div className="-mt-1 flex flex-wrap justify-between gap-x-3">
            <Button variant="ghost" size="sm" className="px-0" disabled={current.saving} onClick={onHold}>
              {t('Put on hold')}
            </Button>
            <Button variant="ghost" size="sm" className="px-0" disabled={current.saving || current.waiting} onClick={onQuote}>
              {t('Make a quote')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** With an empty sale it is grey, but still says what to do and leads there. */
export function ChargeButton({ current, onCharge }: { current: CurrentSale; onCharge: () => void }) {
  const { paid, rest } = current.price;
  if (current.lines.length === 0) {
    return (
      <Button variant="secondary" size="lg" className="w-full bg-bg-surface-2 text-text-tertiary" onClick={onCharge}>
        {t('Add a product first')}
      </Button>
    );
  }
  return (
    <Button size="lg" className="w-full" aria-keyshortcuts="F2" disabled={current.waiting} isLoading={current.saving} onClick={onCharge}>
      {paid > 0 ? t('Charge {amount}', { amount: money(paid) }) : rest > 0 ? t('Save as credit') : t('Save the sale')}
      <kbd aria-hidden className="type-mono ml-1 hidden opacity-80 lg:inline">
        F2
      </kbd>
    </Button>
  );
}

/** The problem to show in this part of the panel, once the shopkeeper tried to charge. */
const problemAt = ({ problem }: CurrentSale, where: 'customer' | 'discount' | 'amount') => problem?.where === where && t(problem.text);

function CustomerPart({ current, onAdding, unfinished }: Pick<SalePanelProps, 'current' | 'onAdding' | 'unfinished'>) {
  const { customer } = current.sale;
  const account = useCustomerAccount(customer?.contactId ?? null, customer?.companyId ?? null);
  return (
    <div className="flex flex-col gap-2">
      <Field label={t('Customer')} error={problemAt(current, 'customer')}>
        <CustomerPicker value={customer} onChange={(chosen) => current.change({ customer: chosen })} onAdding={onAdding} unfinished={unfinished} />
      </Field>
      {customer && <CustomerDebt debts={account.debts} added={current.price.rest} />}
    </div>
  );
}

/** "." alone, before the next digit, would not be a number. */
const typedNumber = (typed: string) => typed.replace(/^\./, '0.');

function TotalPart({ current }: { current: CurrentSale }) {
  const { sale, price, change } = current;
  const [opened, setOpened] = useState(false);
  const error = problemAt(current, 'discount');
  const open = opened || Boolean(error);
  const value = sale.discount ?? (price.discountValue > 0 ? String(price.discountValue) : '');
  return (
    <>
      <div className="bg-bg-surface lg:sticky lg:top-0 lg:z-20 lg:-my-2 lg:py-2">
        {price.discount > 0 && (
          <dl className="type-small">
            <Row label={t('Before discounts')}>{amount(price.gross)}</Row>
            <Row label={price.discountUnit === 'percent' ? t('Discount of {rate}%', { rate: formatNumber(price.discountValue, 2) }) : t('Discount')}>
              −{amount(price.discount)}
            </Row>
          </dl>
        )}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span className="type-label">{t('Total')}</span>
          {price.gross > 0 && (
            <Button variant="ghost" size="sm" className="px-0" aria-expanded={open} onClick={() => setOpened(!open)}>
              {price.discount > 0 ? t('Change the discount') : t('+ Discount')}
            </Button>
          )}
        </div>
        <BigAmount value={price.total} />
      </div>
      {open && price.gross > 0 && (
        <Field label={t('Discount on the total')} quiet error={error}>
          <AmountUnitInput
            autoFocus
            value={value}
            // An emptied field goes back to the usual discount of the customer chosen later.
            onChange={(typed) => change({ discount: typed || sale.customer ? typedNumber(typed) : null, discountUnit: price.discountUnit })}
            unit={price.discountUnit}
            onUnitChange={(discountUnit) => change({ discount: value || sale.discount, discountUnit })}
          />
        </Field>
      )}
    </>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3">
    <dt className="text-text-tertiary">{label}</dt>
    <dd className="type-mono">{children}</dd>
  </div>
);

const ON_PHONE: Array<Sale['method']> = ['orange_money', 'moov_money', 'wave'];

function PaymentPart({ current }: { current: CurrentSale }) {
  const { sale, price, change } = current;
  const [other, setOther] = useState(false);
  const { data: org } = useOrg();
  // Beside the sale the height is short; on a phone the width is.
  const wide = useWide();
  const cash = sale.method === 'cash';
  const notes = cash ? cashAmounts(price.total, org?.currency) : [];
  // Also open for an amount typed before the page was left.
  const typing = other || (sale.received !== '' && !notes.includes(Number(sale.received)));
  const error = problemAt(current, 'amount');
  const payable = price.total > 0;
  const section = useRef<HTMLElement>(null);
  const outcome = price.change > 0 || price.rest > 0;
  // The outcome shown above the button takes room: what was just tapped or is being typed must not slip under it.
  useEffect(() => {
    if (outcome) section.current?.querySelector(':focus')?.scrollIntoView({ block: 'nearest' });
  }, [outcome]);
  const delays = [...new Set([7, 15, 30, current.days])].sort((a, b) => a - b);
  return (
    <section ref={section} aria-label={t('Payment')} className="isolate flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <span className="type-label">{t('Payment')}</span>
        <PaymentMethods
          credit
          columns={wide ? 4 : 3}
          value={sale.method}
          onChange={(method) => {
            if (method === sale.method) return;
            setOther(false);
            change({ method, received: '' });
          }}
        />
      </div>
      {payable && cash && (
        <div className="flex flex-col gap-1">
          <span className="type-small text-text-tertiary">{t('Amount received')}</span>
          <Segmented
            label={t('Amount received')}
            columns={notes.length === 0 ? 2 : notes.length === 2 ? (wide ? 4 : 2) : 3}
            // Five boxes: the last one fills the second row.
            className="[&>:last-child:nth-child(5)]:col-span-2"
            options={[
              { value: '', label: amount(price.total) },
              ...notes.map((note) => ({ value: String(note), label: amount(note) })),
              { value: 'other', label: t('Other amount') },
            ]}
            value={typing ? 'other' : sale.received}
            onChange={(chosen) => {
              if (chosen === 'other' && typing) return;
              setOther(chosen === 'other');
              change({ received: chosen === 'other' ? '' : chosen });
            }}
          />
        </div>
      )}
      {payable && typing && (
        <Field label={cash ? t('Other amount') : t('Amount received')} quiet error={error}>
          <AmountInput
            autoFocus={other}
            decimals={currencyDecimals()}
            value={sale.received}
            onChange={(received) => change({ received: typedNumber(received) })}
          />
        </Field>
      )}
      {payable && !cash && sale.method !== 'credit' && !typing && (
        <Button variant="ghost" size="sm" className="-my-2 self-start px-0" onClick={() => setOther(true)}>
          {t('Pay only a part')}
        </Button>
      )}
      {price.paid > 0 && ON_PHONE.includes(sale.method) && (
        <p className="type-small">{t('Check that {amount} has arrived on your phone before you confirm.', { amount: money(price.paid) })}</p>
      )}
      {price.rest > 0 && (
        <div className="flex flex-col gap-1">
          <span className="type-small text-text-tertiary">{t('Payment delay')}</span>
          <Segmented
            label={t('Payment delay')}
            columns={delays.length === 4 ? 2 : 3}
            options={delays.map((count) => ({ value: String(count), label: count === 0 ? t('Today') : t('{count} day|{count} days', { count }) }))}
            value={String(current.days)}
            onChange={(count) => change({ days: Number(count) })}
          />
        </div>
      )}
    </section>
  );
}

/** What the payment comes to: change to give back, or a rest to pay later. */
function Outcome({ current: { price, days, sale, problem } }: { current: CurrentSale }) {
  if (price.change > 0) {
    return (
      <div role="status" className="flex flex-wrap items-baseline justify-between gap-x-3 bg-accent-soft px-3 py-2 text-success">
        <span className="type-small">{t('Change to give back')}</span>
        <span className="type-title">{money(price.change)}</span>
      </div>
    );
  }
  if (!(price.rest > 0)) return null;
  return (
    <Message tone="warning" className="type-small">
      <p>{t('{amount} left to pay, by {date}', { amount: money(price.rest), date: shortDate(addDays(new Date(), days)) })}</p>
      {!sale.customer && !problem && <p>{t('Choose who will pay later.')}</p>}
    </Message>
  );
}

/** Comes into view by itself: on a phone the button pressed can be far from it. */
function InView({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which is not a clean-up function.
    box.current?.scrollIntoView({ block: 'center' });
  }, []);
  return <div ref={box}>{children}</div>;
}

const Alert = ({ children }: { children: React.ReactNode }) => (
  <InView>
    <Message tone="error">{children}</Message>
  </InView>
);

function SaleError({ error, sale: { id, customer }, onOpen }: { error: Error; sale: Sale; onOpen: () => void }) {
  if (alreadySaved(error)) {
    return (
      <InView>
        <SaveError error={error} id={id} onOpen={onOpen} />
      </InView>
    );
  }
  if (error.message === 'This goes over the credit limit') {
    const page = customer?.contactId ? `/contacts/${customer.contactId}` : `/companies/${customer?.companyId}`;
    return (
      <Alert>
        <p className="font-semibold">{t('This goes over the credit limit')}</p>
        <p>{t('Take the payment now, or raise the limit on the customer’s page.')}</p>
        <Link to={page} className="inline-block py-2.5 text-error underline underline-offset-2 hover:text-text-primary">
          {t('Open the customer’s page')}
        </Link>
      </Alert>
    );
  }
  return (
    <Alert>
      {error.message in errors
        ? t('The sale was not saved: {reason}', { reason: t(error.message) })
        : resendText(error)}
    </Alert>
  );
}

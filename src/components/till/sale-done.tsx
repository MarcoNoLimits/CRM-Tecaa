import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useChangePaymentMethod, useDocument } from '../../hooks/use-shop';
import { shortDate } from '../../lib/dates';
import { documentNumber, documentSums, METHOD_NAMES, quantity } from '../../lib/documents';
import { amount, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails, PaymentMethod } from '../../types/schema';
import { DocumentActions } from '../shop/document-actions';
import { PaymentMethods } from '../shop/payment-methods';
import { dueStatus } from '../shop/status';
import { Button, Field, Input, Message, PersonBadge } from '../ui';
import { BigAmount } from './big-amount';

const paidText = (method: PaymentMethod) =>
  method === 'cash'
    ? t('Paid in cash')
    : method === 'card'
      ? t('Paid by card')
      : method === 'transfer'
        ? t('Paid by bank transfer')
        : t('Paid by {method}', { method: t(METHOD_NAMES[method]) });

/** After the payment, or after making a quote. On a phone it takes the whole screen and lists what was sold. */
export function SaleDone({ sale, change, onNext }: { sale: DocumentWithDetails; change: number; onNext: () => void }) {
  // Follows a payment method corrected below.
  const doc = useDocument(sale.id).data ?? sale;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const [typedPhone, setTypedPhone] = useState('');
  const [badPhone, setBadPhone] = useState(false);
  const phoneField = useRef<HTMLInputElement>(null);

  const quote = doc.type === 'quote';
  const payment = doc.payments[0];
  const paid = Number(doc.paid);
  const owed = quote ? 0 : Number(doc.owed);
  const giveBack = payment?.method === 'cash' ? change : 0;
  const phone = doc.contacts?.phone ?? doc.companies?.phone;

  return (
    <>
      <div className="-mx-4 -mt-6 flex flex-col gap-2 bg-accent px-5 py-6 text-on-accent sm:-mx-10 sm:-mt-8 sm:px-10 lg:m-0 lg:bg-accent-soft lg:p-4 lg:text-accent">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <Check size={32} strokeWidth={1.5} aria-hidden />
          <h2 ref={title} tabIndex={-1} className="type-label outline-none">
            {quote ? t('Quote saved') : t('Sale saved')}
          </h2>
        </div>
        <div>
          <p>{giveBack > 0 ? t('Change to give back') : t('Total')}</p>
          <BigAmount value={giveBack > 0 ? giveBack : doc.total} />
        </div>
        {giveBack > 0 && (
          <dl>
            <Fact label={t('Total')} value={money(doc.total)} />
            <Fact label={t('Amount received')} value={money(paid + giveBack)} />
          </dl>
        )}
        {quote && doc.due_date && <p>{t('Valid until {date}', { date: shortDate(doc.due_date) })}</p>}
        {!quote && owed === 0 && giveBack === 0 && <p>{payment ? paidText(payment.method) : t('Paid')}</p>}
        {owed > 0 && paid === 0 && (
          <>
            <p className="break-words">{t('Saved as credit for {name}', { name: doc.customer_name ?? '' })}</p>
            <p>{dueStatus(doc.due_date).text}</p>
          </>
        )}
        {owed > 0 && paid > 0 && (
          <>
            <dl>
              <Fact label={payment ? paidText(payment.method) : t('Paid')} value={money(paid)} />
              <Fact label={t('Still to pay')} value={money(owed)} />
            </dl>
            <p>{dueStatus(doc.due_date).text}</p>
          </>
        )}
      </div>
      {payment && <CorrectMethod payment={payment} />}
      <div className="flex items-center gap-3">
        {doc.customer_name && <PersonBadge name={doc.customer_name} />}
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{doc.customer_name ?? t('Walk-in customer')}</p>
          {phone && <p className="type-small text-text-tertiary">{phone}</p>}
        </div>
        <Link to={`/documents/${doc.id}`} className="link type-mono py-3">
          {documentNumber(doc)}
        </Link>
      </div>
      {!phone && (
        <Field label={t('WhatsApp number')} hint={t('Optional')} error={badPhone && t('This number is too short. Example: 76 12 34 56')}>
          <Input
            ref={phoneField}
            type="tel"
            autoComplete="off"
            value={typedPhone}
            onChange={(e) => {
              setTypedPhone(e.target.value);
              setBadPhone(false);
            }}
          />
        </Field>
      )}
      <SoldLines doc={doc} />
      <div className="sticky bottom-0 -mx-4 border-t bg-bg-surface px-4 py-4 sm:-mx-10 sm:px-10 lg:static lg:m-0 lg:border-0 lg:p-0">
        <DocumentActions doc={doc} phone={typedPhone.trim()}
          onBadPhone={() => {
            setBadPhone(true);
            phoneField.current?.focus();
          }}
        >
          <Button variant="secondary" onClick={onNext}>
            {t('New sale')}
          </Button>
        </DocumentActions>
      </div>
    </>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-wrap justify-between gap-x-3">
    <dt>{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>
);

function SoldLines({ doc }: { doc: DocumentWithDetails }) {
  const line = 'flex items-center justify-between gap-3 border-t py-3';
  const tax = documentSums(doc)?.tax;
  return (
    <div className="lg:hidden">
      {doc.document_items.map((item) => (
        <div key={item.id} className={line}>
          <div className="min-w-0">
            <p className="break-words font-semibold">{item.name}</p>
            <p className="type-small text-text-tertiary">
              {quantity(Number(item.quantity))} × {amount(item.unit_price)}
            </p>
            {item.serials && <p className="type-small break-words text-text-tertiary">{item.serials.join(', ')}</p>}
          </div>
          <span className="type-mono">{amount(item.total)}</span>
        </div>
      ))}
      {Number(doc.discount) > 0 && (
        <div className={line}>
          <span>{t('Discount')}</span>
          <span className="type-mono">−{amount(doc.discount)}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-text-primary pt-3 font-semibold">
        <span>{t('Total')}</span>
        <span className="type-mono">{amount(doc.total)}</span>
      </div>
      {tax && (
        <div className="type-small flex justify-between gap-3 text-text-tertiary">
          <span>{tax.label}</span>
          <span>{tax.value}</span>
        </div>
      )}
    </div>
  );
}

function CorrectMethod({ payment }: { payment: DocumentWithDetails['payments'][number] }) {
  const [open, setOpen] = useState(false);
  const correct = useChangePaymentMethod();
  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="-my-3 self-start px-0" onClick={() => setOpen(true)}>
        {t('Change the payment method')}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <PaymentMethods
        value={payment.method}
        onChange={(method) => {
          if (correct.isPending) return;
          if (method === payment.method) setOpen(false);
          else correct.mutate({ p_payment: payment.id, p_method: method }, { onSuccess: () => setOpen(false) });
        }}
      />
      {correct.isError && <Message tone="error">{t("Couldn't save. Try again.")}</Message>}
    </div>
  );
}

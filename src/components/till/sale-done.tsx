import { Check, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useChangePaymentMethod, useDocument, useOrg } from '../../hooks/use-shop';
import { documentNumber, documentSums, documentText, METHOD_NAMES, quantity, whatsappLink } from '../../lib/documents';
import { formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails, PaymentMethod } from '../../types/schema';
import { PaymentMethods } from '../shop/payment-methods';
import { dueStatus } from '../shop/status';
import { Button, Message, PersonBadge } from '../ui';

const paidText = (method: PaymentMethod) =>
  method === 'cash'
    ? t('Paid in cash')
    : method === 'card'
      ? t('Paid by card')
      : method === 'transfer'
        ? t('Paid by bank transfer')
        : t('Paid by {method}', { method: t(METHOD_NAMES[method]) });

/** After the payment. On a phone it takes the whole screen and lists what was sold. */
export function SaleDone({ sale, change, onNext }: { sale: DocumentWithDetails; change: number; onNext: () => void }) {
  const { data: org } = useOrg();
  // Follows a payment method corrected below.
  const doc = useDocument(sale.id).data ?? sale;
  const [sent, setSent] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);

  const payment = doc.payments[0];
  const onCredit = Number(doc.owed) > 0;
  const phone = doc.contacts?.phone ?? doc.companies?.phone;

  return (
    <>
      <div className="-mx-4 -mt-6 flex flex-col gap-2 bg-accent px-5 py-6 text-on-accent sm:-mx-10 sm:-mt-8 sm:px-10 lg:m-0 lg:bg-accent-soft lg:p-6 lg:text-accent">
        <Check size={32} strokeWidth={1.5} aria-hidden />
        <h2 ref={title} tabIndex={-1} className="type-amount break-words outline-none lg:[font:600_24px/32px_var(--font-display)]">
          {money(doc.total)}
        </h2>
        <p>{onCredit ? t('Saved as credit for {name}', { name: doc.customer_name ?? '' }) : payment ? paidText(payment.method) : t('Paid')}</p>
        {onCredit && <p>{dueStatus(doc.due_date).text}</p>}
        {change > 0 && payment?.method === 'cash' && <p className="font-semibold">{t('Give back {amount}', { amount: money(change) })}</p>}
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
      <SoldLines doc={doc} />
      <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t bg-bg-surface px-4 py-4 sm:-mx-10 sm:px-10 lg:static lg:m-0 lg:border-0 lg:p-0">
        <Button
          size="lg"
          className="px-2"
          disabled={!org}
          onClick={() => {
            if (!org) return;
            window.open(whatsappLink(phone, documentText(doc, org)), '_blank', 'noopener');
            setSent(true);
          }}
        >
          <MessageCircle size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
          {sent ? t('Receipt sent') : t('Send the receipt on WhatsApp')}
        </Button>
        <Button variant="secondary" onClick={onNext}>
          {t('New sale')}
        </Button>
      </div>
    </>
  );
}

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
              {quantity(Number(item.quantity))} × {formatNumber(Number(item.unit_price), 2)}
            </p>
            {item.serials && <p className="type-small break-words text-text-tertiary">{item.serials.join(', ')}</p>}
          </div>
          <span className="type-mono">{formatNumber(Number(item.total), 2)}</span>
        </div>
      ))}
      {Number(doc.discount) > 0 && (
        <div className={line}>
          <span>{t('Discount')}</span>
          <span className="type-mono">−{formatNumber(Number(doc.discount), 2)}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-text-primary pt-3 font-semibold">
        <span>{t('Total')}</span>
        <span className="type-mono">{formatNumber(Number(doc.total), 2)}</span>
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

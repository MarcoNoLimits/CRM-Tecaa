import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChangePaymentMethod, useLinkedDocuments } from '../../hooks/use-shop';
import { relativeDay, timeOf } from '../../lib/dates';
import { METHOD_NAMES } from '../../lib/documents';
import { money } from '../../lib/format';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DocumentWithDetails, Payment } from '../../types/schema';
import { PaymentMethods } from '../shop/payment-methods';
import { Button, Message } from '../ui';
import { documentHistory } from './document-view';

export function DocumentHistory({ doc }: { doc: DocumentWithDetails }) {
  const { data: linked, isError, refetch } = useLinkedDocuments(doc);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="type-label">{t('History')}</h2>
      {isError && (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the linked documents.")}
          <Button variant="secondary" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      )}
      <ul>
        {documentHistory(doc, linked ?? []).map(({ key, text, date, to, payment }) => (
          <li key={key} className="border-t py-3">
            {payment ? (
              <PaymentLine payment={payment} />
            ) : to ? (
              <Link to={`/documents/${to}`} className="link -my-2.5 block py-2.5">
                {text}
              </Link>
            ) : (
              <p>{text}</p>
            )}
            <p className="type-small text-text-tertiary">
              {relativeDay(date)}, {timeOf(date)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A payment, whose method can be corrected: the amount cannot. */
function PaymentLine({ payment }: { payment: Payment }) {
  const changeMethod = useChangePaymentMethod();
  const [open, setOpen] = useState(false);
  return (
    <div className={cn('flex flex-col gap-3', open && 'pb-2')}>
      <div className="flex items-start justify-between gap-3">
        <p>
          {t('{amount} received', { amount: money(payment.amount) })}, {t(METHOD_NAMES[payment.method])}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="-my-2.5 shrink-0"
          aria-expanded={open}
          aria-label={t('Change how {amount} was paid', { amount: money(payment.amount) })}
          onClick={() => setOpen(!open)}
        >
          {open ? t('Close') : t('Change')}
        </Button>
      </div>
      {open && (
        <PaymentMethods
          value={payment.method}
          onChange={(method) => {
            if (changeMethod.isPending) return;
            if (method === payment.method) return setOpen(false);
            changeMethod.mutate({ p_payment: payment.id, p_method: method }, { onSuccess: () => setOpen(false) });
          }}
        />
      )}
      {changeMethod.isError && <Message tone="error">{errorText(changeMethod.error)}</Message>}
    </div>
  );
}

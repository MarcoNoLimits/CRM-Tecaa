import { useState } from 'react';
import { useAddPayment } from '../../hooks/use-shop';
import { currencySymbol, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails, PaymentMethod } from '../../types/schema';
import { AmountInput } from '../shop/amount-input';
import { PaymentMethods } from '../shop/payment-methods';
import { RemindButton } from '../shop/remind-button';
import { DocumentStatus } from '../shop/status';
import { Button, ButtonLink, Field, Message } from '../ui';
import { canInvoice, signedNumber } from './document-view';

/** What is left to pay or to do. */
export function DocumentPanel({ doc }: { doc: DocumentWithDetails }) {
  const owed = Number(doc.owed);
  const paid = Number(doc.paid);
  const settled = doc.type === 'invoice' && doc.status === 'issued' && owed === 0;
  const canDeliver = doc.status === 'issued' && (doc.type === 'order' || (doc.type === 'invoice' && Boolean(doc.customer_name)));
  return (
    <section aria-label={t('Payment and next steps')} className="flex flex-col gap-5 border p-4 sm:p-6">
      <div aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div>
            <p>{owed > 0 ? t('Still to pay') : settled ? t('Everything is paid') : t('Total')}</p>
            <p className="type-title">{owed > 0 ? money(owed) : `${signedNumber(doc)}\u00a0${currencySymbol()}`}</p>
          </div>
          <DocumentStatus doc={doc} />
        </div>
        {owed > 0 && paid > 0 && (
          <p className="type-small text-text-tertiary">
            {t('{paid} already paid out of {total}', { paid: money(paid), total: money(doc.total) })}
          </p>
        )}
      </div>

      {doc.status === 'cancelled' && (
        <Message tone="warning">{t('A credit note cancelled this invoice. Nothing is left to pay.')}</Message>
      )}
      {owed > 0 && <TakePayment key={owed} doc={doc} owed={owed} />}
      {canInvoice(doc) && (
        <ButtonLink size="lg" to={`/documents/new?type=invoice&source=${doc.id}`}>
          {t('Make invoice')}
        </ButtonLink>
      )}
      {canDeliver && (
        <ButtonLink variant="secondary" to={`/documents/new?type=delivery_note&source=${doc.id}`}>
          {t('Delivery note')}
        </ButtonLink>
      )}
    </section>
  );
}

function TakePayment({ doc, owed }: { doc: DocumentWithDetails; owed: number }) {
  const addPayment = useAddPayment();
  const [typed, setTyped] = useState(String(owed));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const amount = Number(typed);
  const tooMuch = amount > owed;
  return (
    <>
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          addPayment.mutate({ p_document: doc.id, p_method: method, p_amount: amount });
        }}
      >
        <Field
          label={t('Amount received')}
          hint={t('You can take part of it')}
          error={tooMuch && t('The customer owes {amount}. Enter that amount or less.', { amount: money(owed) })}
        >
          <AmountInput value={typed} onChange={setTyped} />
        </Field>
        <PaymentMethods value={method} onChange={setMethod} />
        {addPayment.isError && <Message tone="error">{t((addPayment.error as Error).message)}</Message>}
        <Button
          type="submit"
          size="lg"
          isLoading={addPayment.isPending}
          // Once saved, it waits for the new balance, which replaces this form: a second tap would charge twice.
          disabled={!(amount > 0) || tooMuch || addPayment.isSuccess}
        >
          {amount > 0 && !tooMuch ? t('Charge {amount}', { amount: money(amount) }) : t('Take payment')}
        </Button>
      </form>
      <RemindButton
        documentIds={[doc.id]}
        name={doc.customer_name ?? ''}
        phone={doc.contacts?.phone ?? doc.companies?.phone}
        owed={owed}
        label={t('Send a reminder')}
        className="text-base"
      />
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useAddPayment, useLeftOn, useLinkedDocuments } from '../../hooks/use-shop';
import { currencyDecimals, currencySymbol, money } from '../../lib/format';
import { resendText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { focusIfLost } from '../../lib/keep-focus';
import type { DocumentWithDetails, PaymentMethod } from '../../types/schema';
import { AmountInput } from '../shop/amount-input';
import { PaymentMethods } from '../shop/payment-methods';
import { RemindButton } from '../shop/remind-button';
import { DocumentStatus } from '../shop/status';
import { Button, ButtonLink, Field, Message } from '../ui';
import { canInvoice, madeFromNotes, signedNumber } from './document-view';

/** What is left to pay or to do. */
export function DocumentPanel({ doc }: { doc: DocumentWithDetails }) {
  const owed = Number(doc.owed);
  const paid = Number(doc.paid);
  const settled = doc.type === 'invoice' && doc.status === 'issued' && owed === 0;
  // The payment form is gone or starts again: what is left to pay is read instead.
  const balance = useRef<HTMLParagraphElement>(null);
  const before = useRef(paid);
  useEffect(() => {
    if (before.current !== paid) focusIfLost(balance.current);
    before.current = paid;
  }, [paid]);
  // Also once the order is invoiced: the goods may leave later.
  const deliverable = doc.status !== 'cancelled' && (doc.type === 'order' || (doc.type === 'invoice' && Boolean(doc.customer_name)));
  const linked = useLinkedDocuments(doc);
  const known = linked.isError || (linked.data && !madeFromNotes(doc, linked.data));
  const toDeliver = useLeftOn(deliverable ? [doc.id] : [], 'delivery_note');
  const toTransport = useLeftOn(deliverable ? [doc.id] : [], 'transport_note');
  const remains = (left: typeof toDeliver) => left.isError || left.data?.some(({ quantity }) => Number(quantity) > 0);
  const canDeliver = deliverable && known && remains(toDeliver);
  return (
    <section aria-label={t('Payment and next steps')} className="flex flex-col gap-5 border p-4 sm:p-6">
      <div aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div>
            <p>{owed > 0 ? t('Still to pay') : settled ? t('Everything is paid') : t('Total')}</p>
            <p ref={balance} tabIndex={-1} className="type-title outline-none">{owed > 0 ? money(owed) : `${signedNumber(doc)}\u00a0${currencySymbol()}`}</p>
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
        <div className="flex flex-wrap gap-3 [&>*]:flex-auto">
          <ButtonLink variant="secondary" to={`/documents/new?type=delivery_note&source=${doc.id}`}>
            {t('Delivery note')}
          </ButtonLink>
          {remains(toTransport) && (
            <ButtonLink variant="secondary" to={`/documents/new?type=transport_note&source=${doc.id}`}>
              {t('Transport note')}
            </ButtonLink>
          )}
        </div>
      )}
    </section>
  );
}

function TakePayment({ doc, owed }: { doc: DocumentWithDetails; owed: number }) {
  const addPayment = useAddPayment();
  // This form is made anew once the balance has changed, so the next payment gets its own id.
  const [id] = useState(() => crypto.randomUUID());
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
          addPayment.mutate({ p_id: id, p_document: doc.id, p_method: method, p_amount: amount });
        }}
      >
        <Field
          label={t('Amount received')}
          hint={t('You can take part of it')}
          error={tooMuch && t('The customer owes {amount}. Enter that amount or less.', { amount: money(owed) })}
        >
          <AmountInput decimals={currencyDecimals()} value={typed} onChange={setTyped} />
        </Field>
        <PaymentMethods value={method} onChange={setMethod} />
        {addPayment.isError && <Message tone="error">{resendText(addPayment.error)}</Message>}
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

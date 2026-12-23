import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { AmountInput } from '../../components/shop/amount-input';
import { DocumentActions } from '../../components/shop/document-actions';
import { PaymentMethods } from '../../components/shop/payment-methods';
import { Receipt } from '../../components/shop/receipt';
import { Button, Input, Skeleton } from '../../components/ui';
import { useAddPayment, useCancelInvoice, useChangePaymentMethod, useDocument } from '../../hooks/use-shop';
import { documentName, METHOD_NAMES } from '../../lib/documents';
import { format, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { PAYMENT_METHODS, type DocumentWithDetails, type PaymentMethod } from '../../types/schema';

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: doc, isError } = useDocument(id);
  const { data: source } = useDocument(doc?.source_id);
  const copyAs = (type: string) => navigate(`/documents/new?type=${type}&from=${id}`);

  if (isError) return <p className="p-6 text-text-tertiary">{t('Document not found.')}</p>;
  if (!doc) return <Skeleton className="m-6 h-96 rounded-radius-lg" />;
  const estimate = doc.type === 'quote' || doc.type === 'proforma';

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <button
        type="button"
        onClick={() => navigate('/documents')}
        className="flex items-center gap-1 text-sm text-text-tertiary hover:text-text-primary"
      >
        <ChevronLeft size={16} />
        {t('Documents')}
      </button>
      <h1 className="text-2xl font-[590] text-text-primary">{documentName(doc)}</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,26rem)_minmax(0,22rem)] gap-6 items-start">
        <div className="space-y-4">
          <Receipt doc={doc} />
          <DocumentActions doc={doc} />
        </div>

        <div className="space-y-5">
          {estimate && doc.status === 'issued' && (
            <Button className="w-full" onClick={() => copyAs('invoice')}>
              {t('Turn into an invoice')}
            </Button>
          )}
          {doc.owed > 0 && <TakePayment key={doc.owed} doc={doc} />}
          {doc.payments.length > 0 && <Payments doc={doc} />}

          <div className="flex flex-wrap gap-2">
            {doc.type === 'invoice' && doc.status === 'issued' && doc.customer_name && (
              <Button variant="secondary" size="sm" onClick={() => copyAs('delivery_note')}>
                {t('Make a delivery note')}
              </Button>
            )}
            {doc.type !== 'credit_note' && !(estimate && doc.status === 'issued') && (
              <Button variant="secondary" size="sm" onClick={() => copyAs(doc.type)}>
                {t('Copy to a new document')}
              </Button>
            )}
          </div>

          {source && (
            <button
              type="button"
              onClick={() => navigate(`/documents/${source.id}`)}
              className="text-sm text-accent-hover hover:underline"
            >
              {t('From {document}', { document: documentName(source) })}
            </button>
          )}
          {doc.type === 'invoice' && doc.status === 'issued' && <CancelInvoice doc={doc} />}
        </div>
      </div>
    </div>
  );
}

function TakePayment({ doc }: { doc: DocumentWithDetails }) {
  const addPayment = useAddPayment();
  const [amount, setAmount] = useState(String(doc.owed));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const value = Number(amount);

  return (
    <div className="p-4 space-y-3 bg-bg-panel border border-border-default rounded-radius-lg">
      <p className="text-sm font-[590] text-warning">{t('{amount} to pay', { amount: money(doc.owed) })}</p>
      <PaymentMethods value={method} onChange={setMethod} />
      <AmountInput label={t('Amount received')} value={amount} onChange={setAmount} />
      <Button
        className="w-full"
        disabled={!(value > 0) || value > doc.owed || addPayment.isPending}
        onClick={() => addPayment.mutate({ p_document: doc.id, p_method: method, p_amount: value })}
      >
        {t('Record payment')}
      </Button>
      {addPayment.isError && <p className="text-sm text-error">{t((addPayment.error as Error).message)}</p>}
    </div>
  );
}

function Payments({ doc }: { doc: DocumentWithDetails }) {
  const changeMethod = useChangePaymentMethod();
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-[590] text-text-primary">{t('Payments')}</h2>
      {doc.payments.map((payment) => (
        <div key={payment.id} className="flex items-center gap-3 text-sm">
          <span className="flex-1 text-text-secondary">{format(new Date(payment.created_at), 'MMM d')}</span>
          <select
            aria-label={t('Payment method')}
            value={payment.method}
            onChange={(e) => changeMethod.mutate({ p_payment: payment.id, p_method: e.target.value as PaymentMethod })}
            className="px-2 py-1.5 bg-bg-surface border border-border-default rounded-radius-md text-text-primary"
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {t(METHOD_NAMES[method])}
              </option>
            ))}
          </select>
          <span className="text-text-primary tabular-nums">{money(payment.amount)}</span>
        </div>
      ))}
    </div>
  );
}

function CancelInvoice({ doc }: { doc: DocumentWithDetails }) {
  const navigate = useNavigate();
  const cancel = useCancelInvoice();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="block text-sm text-text-tertiary hover:text-error">
        {t('Cancel this invoice')}
      </button>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const creditNote = await cancel.mutateAsync({ p_document: doc.id, p_reason: reason });
        navigate(`/documents/${creditNote}`);
      }}
      className="p-4 space-y-3 border border-border-default rounded-radius-lg"
    >
      <p className="text-sm text-text-secondary">
        {t('This creates a credit note for the full amount and puts the products back in stock.')}
      </p>
      <Input
        autoFocus
        required
        aria-label={t('Reason')}
        placeholder={t('Reason')}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={!reason.trim() || cancel.isPending}>
          {t('Create the credit note')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t('Keep the invoice')}
        </Button>
      </div>
      {cancel.isError && <p className="text-sm text-error">{t((cancel.error as Error).message)}</p>}
    </form>
  );
}

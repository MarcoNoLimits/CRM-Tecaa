import { useOrg } from '../../hooks/use-shop';
import { documentName, METHOD_NAMES, quantity, taxBreakdown } from '../../lib/documents';
import { format, formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails } from '../../types/schema';

const row = 'flex justify-between gap-4';

/** A document on screen and on a receipt printer. The A4 version is the PDF in lib/pdf.ts. */
export function Receipt({ doc }: { doc: DocumentWithDetails }) {
  const { data: org } = useOrg();
  if (!org) return null;
  const priced = doc.type !== 'delivery_note';
  const { base, tax } = taxBreakdown(doc.total, doc.tax_rate);

  return (
    <div className="receipt bg-text-primary text-bg-primary rounded-radius-md p-5 text-sm space-y-3">
      <div className="text-center">
        <p className="text-base font-[590]">{org.name}</p>
        {org.address && <p>{org.address}</p>}
        {org.phone && <p>{org.phone}</p>}
        {org.tax_id && (
          <p>
            {t('Tax number')}: {org.tax_id}
          </p>
        )}
      </div>
      <div>
        <p className="font-[590]">{documentName(doc)}</p>
        <p>{format(new Date(doc.created_at), 'dd/MM/yyyy HH:mm')}</p>
        {doc.customer_name && <p>{doc.customer_name}</p>}
        {doc.due_date && (
          <p>
            {doc.type === 'invoice' ? t('Pay before') : t('Valid until')}:{' '}
            {format(new Date(`${doc.due_date}T12:00:00`), 'dd/MM/yyyy')}
          </p>
        )}
      </div>
      <div className="border-y border-dashed border-current py-3 space-y-1.5">
        {doc.document_items.map((item) => (
          <div key={item.id} className={row}>
            <span>
              {quantity(item.quantity)} x {item.name}
            </span>
            {priced && <span className="shrink-0 tabular-nums">{money(item.quantity * item.unit_price)}</span>}
          </div>
        ))}
      </div>
      {priced && (
        <div className="space-y-1 tabular-nums">
          {doc.discount > 0 && (
            <div className={row}>
              <span>{t('Discount')}</span>
              <span>-{money(doc.discount)}</span>
            </div>
          )}
          {doc.tax_rate > 0 && (
            <>
              <div className={row}>
                <span>{t('Total before tax')}</span>
                <span>{money(base)}</span>
              </div>
              <div className={row}>
                <span>{t('Tax {rate}%', { rate: formatNumber(doc.tax_rate, 2) })}</span>
                <span>{money(tax)}</span>
              </div>
            </>
          )}
          <div className={`${row} text-base font-[590]`}>
            <span>{t('Total')}</span>
            <span>{money(doc.total)}</span>
          </div>
          {doc.payments.map((payment) => (
            <div key={payment.id} className={row}>
              <span>{t(METHOD_NAMES[payment.method])}</span>
              <span>{money(payment.amount)}</span>
            </div>
          ))}
          {doc.owed > 0 && (
            <div className={`${row} font-[590]`}>
              <span>{t('Still to pay')}</span>
              <span>{money(doc.owed)}</span>
            </div>
          )}
        </div>
      )}
      {doc.status === 'cancelled' && <p className="text-center font-[590]">{t('Cancelled')}</p>}
      {doc.notes && <p className="whitespace-pre-line">{doc.notes}</p>}
      <p className="text-center">{org.receipt_note || t('Thank you, see you soon')}</p>
    </div>
  );
}

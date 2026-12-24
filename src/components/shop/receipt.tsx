import type { ReactNode } from 'react';
import { useDocument, useOrg } from '../../hooks/use-shop';
import { documentDetails, documentName, documentSums, labelled, lineDiscount, quantity, signedAmount } from '../../lib/documents';
import { amount, format } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentItem, DocumentWithDetails } from '../../types/schema';

/** A document on screen and on a receipt printer (58 or 80 mm). The A4 version is the PDF in lib/pdf.ts. */
export function Receipt({ doc }: { doc: DocumentWithDetails }) {
  const { data: org } = useOrg();
  const { data: cancelled } = useDocument(doc.type === 'credit_note' ? doc.source_id : null);
  if (!org) return null;
  const sums = documentSums(doc);
  const phone = doc.contacts?.phone ?? doc.companies?.phone;

  return (
    <div className="receipt type-small space-y-4 break-words border bg-bg-surface p-6 text-text-primary print:border-0">
      <div>
        <p className="type-title print:text-lg">{org.name}</p>
        <div className="text-text-tertiary">
          {org.address && <p className="whitespace-pre-line">{org.address}</p>}
          {org.phone && <p>{org.phone}</p>}
          {org.tax_id && <p>{labelled(t('Tax number'), org.tax_id)}</p>}
        </div>
      </div>

      <div>
        <p className="font-semibold">{documentName(doc)}</p>
        {doc.status === 'cancelled' && <p className="font-semibold">{t('Cancelled')}</p>}
        <p>{format(new Date(doc.created_at), 'dd/MM/yyyy HH:mm')}</p>
        {cancelled && <p>{labelled(t('Cancels'), documentName(cancelled))}</p>}
        {doc.customer_name && <p className="mt-2 font-semibold">{doc.customer_name}</p>}
        {doc.customer_name && phone && <p className="text-text-tertiary">{phone}</p>}
        {documentDetails(doc).map(({ label, value }) => (
          <p key={label}>{labelled(label, value)}</p>
        ))}
      </div>

      <ul>
        {doc.document_items.map((item) => (
          <Line key={item.id} doc={doc} item={item} priced={sums !== null} />
        ))}
      </ul>

      {sums && (
        <div className="space-y-1 border-t border-text-primary pt-3 print:break-inside-avoid">
          {sums.before.map((row) => (
            <Row key={row.label} label={row.label}>
              {row.value}
            </Row>
          ))}
          <div className="type-label flex flex-wrap justify-between gap-x-2">
            <span>{t('Total')}</span>
            <span className="ml-auto whitespace-nowrap">{sums.total}</span>
          </div>
          {sums.tax && <Row label={sums.tax.label}>{sums.tax.value}</Row>}
          {sums.paid.map((row) => (
            <Row key={row.label} label={row.label}>
              {row.value}
            </Row>
          ))}
          {sums.owed && (
            <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
              <span>{t('Still to pay')}</span>
              <span className="ml-auto whitespace-nowrap">{sums.owed}</span>
            </div>
          )}
        </div>
      )}

      {doc.notes && (
        <p className="whitespace-pre-line">{doc.type === 'credit_note' ? labelled(t('Reason'), doc.notes) : doc.notes}</p>
      )}
      {!sums && <p className="border-b border-text-primary pb-16">{t('Received by (name and signature)')}</p>}
      <p className="whitespace-pre-line">{org.receipt_note || t('Thank you, see you soon')}</p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-2">
      <span>{label}</span>
      <span className="type-mono ml-auto">{children}</span>
    </div>
  );
}

function Line({ doc, item, priced }: { doc: DocumentWithDetails; item: DocumentItem; priced: boolean }) {
  const discount = lineDiscount(item);
  return (
    <li className="border-t py-2 print:break-inside-avoid">
      <p className="font-semibold">{item.name}</p>
      <div className="flex justify-between gap-2">
        <span>{priced ? `${quantity(item.quantity)} × ${amount(item.unit_price)}` : item.reference}</span>
        <span className="type-mono">{priced ? signedAmount(doc, item.total) : quantity(item.quantity)}</span>
      </div>
      <div className="text-text-tertiary">
        {discount && priced && <p>{labelled(t('Discount'), discount)}</p>}
        {priced && item.reference && <p>{item.reference}</p>}
        {item.serials && item.serials.length > 0 && (
          <p>
            {t('Serial number: {serials}|Serial numbers: {serials}', {
              count: item.serials.length,
              serials: item.serials.join(', '),
            })}
          </p>
        )}
      </div>
    </li>
  );
}

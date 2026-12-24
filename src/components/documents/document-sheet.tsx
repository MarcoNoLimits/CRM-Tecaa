import { useOrg } from '../../hooks/use-shop';
import {
  type DocumentSums, documentDetails, documentSums, hasPrices, labelled, lineDiscount, paperDate, quantity,
} from '../../lib/documents';
import { currencySymbol, formatNumber } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentItem, DocumentWithDetails } from '../../types/schema';
import { signedNumber } from './document-view';

const amount = (value: number) => formatNumber(Number(value), 2);

/** The document as the customer sees it. */
export function DocumentSheet({ doc }: { doc: DocumentWithDetails }) {
  const { data: org } = useOrg();
  const sums = documentSums(doc);
  const phone = doc.contacts?.phone ?? doc.companies?.phone;
  return (
    <article className="flex flex-col gap-8 border p-4 sm:p-10">
      <div className="flex flex-wrap justify-between gap-6 sm:flex-nowrap">
        <div className="min-w-0">
          <p className="type-title break-words">{org?.name}</p>
          <p className="type-small text-text-tertiary">{[org?.address, org?.phone].filter(Boolean).join(', ')}</p>
          {org?.tax_id && (
            <p className="type-small text-text-tertiary">
              {t('Tax number')} {org.tax_id}
            </p>
          )}
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="type-label break-words">{doc.customer_name ?? t('Walk-in customer')}</p>
          {phone && <p className="type-small text-text-tertiary">{phone}</p>}
        </div>
      </div>
      <Details doc={doc} />
      <Lines doc={doc} />
      {sums && <Totals doc={doc} sums={sums} />}
      {doc.notes && (
        <div>
          <p className="type-small text-text-tertiary">{doc.type === 'credit_note' ? t('Reason') : t('Note')}</p>
          <p className="whitespace-pre-line break-words">{doc.notes}</p>
        </div>
      )}
    </article>
  );
}

function Details({ doc }: { doc: DocumentWithDetails }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-2">
      {[{ label: t('Date'), value: paperDate(doc.created_at) }, ...documentDetails(doc)].map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="type-small text-text-tertiary">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Lines({ doc }: { doc: DocumentWithDetails }) {
  const priced = hasPrices(doc);
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls must be reachable with the keyboard
    <section aria-label={t('Products')} tabIndex={0} className="overflow-x-auto">
      <table className="data-table max-sm:[&_:is(th,td)]:px-2">
        <thead>
          <tr>
            <th scope="col" className="w-2/5">{t('Product')}</th>
            <th scope="col" className="num">{t('Quantity')}</th>
            {priced && <th scope="col" className="num">{t('Price')}</th>}
            {priced && <th scope="col" className="num">{currencySymbol()}</th>}
          </tr>
        </thead>
        <tbody>
          {doc.document_items.map((item) => (
            <tr key={item.id}>
              <th scope="row">
                <span className="break-words">{item.name}</span>
                {item.reference && <span className="type-mono block text-text-tertiary">{item.reference}</span>}
                <LineNotes item={item} priced={priced} />
              </th>
              <td className="num type-mono">{quantity(Number(item.quantity))}</td>
              {priced && <td className="num type-mono">{amount(item.unit_price)}</td>}
              {priced && <td className="num type-mono">{amount(item.total)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function LineNotes({ item, priced }: { item: DocumentItem; priced: boolean }) {
  const discount = priced && lineDiscount(item);
  const notes = [
    priced && Number(item.unit_price) !== Number(item.list_price) && labelled(t('Normal price'), amount(item.list_price)),
    discount && labelled(t('Discount'), discount),
    item.serials?.length &&
      t('Serial number: {serials}|Serial numbers: {serials}', { count: item.serials.length, serials: item.serials.join(', ') }),
  ].filter((note): note is string => Boolean(note));
  return notes.map((note) => (
    <span key={note} className="type-small block break-words text-text-tertiary">
      {note}
    </span>
  ));
}

function Totals({ doc, sums }: { doc: DocumentWithDetails; sums: DocumentSums }) {
  return (
    <div className="flex flex-col gap-2 border-t border-text-primary pt-4">
      {sums.before.map(({ label, value }) => (
        <p key={label} className="flex justify-between gap-4">
          {label}
          <span className="type-mono">{value}</span>
        </p>
      ))}
      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="type-label">{t('Total')}</span>
        <span className="type-title">
          {signedNumber(doc)}&nbsp;{currencySymbol()}
        </span>
      </p>
      {sums.tax && (
        <p className="type-small flex justify-between gap-4 text-text-tertiary">
          {sums.tax.label}
          <span className="type-mono">{sums.tax.value}</span>
        </p>
      )}
    </div>
  );
}

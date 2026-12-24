import { documentName, documentNumber, signedAmount, TYPE_NAMES } from '../../lib/documents';
import { t } from '../../lib/i18n';
import type { DocumentType, DocumentWithDetails, Payment, ShopDocument } from '../../types/schema';

// What the document list and the document page say about a document.

export const FILTERS = ['all', 'unpaid', 'paid', 'quotes', 'deliveries', 'credit_notes'] as const;
export type Filter = (typeof FILTERS)[number];

export const readFilter = (value: string | null): Filter => FILTERS.find((filter) => filter === value) ?? 'all';

export const FILTER_QUERIES: Record<Filter, { unpaid?: boolean; paid?: boolean; types?: DocumentType[] }> = {
  all: {},
  unpaid: { unpaid: true },
  paid: { paid: true },
  quotes: { types: ['quote', 'proforma', 'order'] },
  deliveries: { types: ['delivery_note', 'transport_note'] },
  credit_notes: { types: ['credit_note'] },
};

/** Not charged yet: an invoice can be made from it. */
export const canInvoice = (doc: Pick<ShopDocument, 'type' | 'status'>) =>
  doc.status === 'issued' && doc.type !== 'invoice' && doc.type !== 'credit_note';

/**
 * An invoice for goods that already left with their delivery or transport notes. A note made from the invoice
 * itself, or from the order it charges for, does not count: some of the goods may still have to go.
 */
export const madeFromNotes = (doc: Pick<ShopDocument, 'id' | 'source_id'>, linked: Array<Pick<ShopDocument, 'id' | 'type' | 'source_id' | 'invoice_id'>>) =>
  linked.some(
    (other) =>
      (other.type === 'delivery_note' || other.type === 'transport_note') &&
      (doc.source_id ? other.id === doc.source_id : other.invoice_id === doc.id && other.source_id !== doc.id),
  );

/** "−6 500": a credit note takes money back. */
export const signedNumber = (doc: Pick<ShopDocument, 'type' | 'total'>) => signedAmount(doc, doc.total);

type Kind = Pick<ShopDocument, 'type' | 'owed' | 'status' | 'created_at'> & { payments: Array<Pick<Payment, 'created_at'>> };

/** The small line under a number in the list. `source` is the invoice a credit note cancels. */
export function kindName(doc: Kind, source?: Pick<ShopDocument, 'type' | 'year' | 'number'>): string {
  if (doc.type === 'credit_note' && source) return t('Credit note for {number}', { number: unbroken(source) });
  // A sale and its payment are saved together, so they have the very same time.
  const paidAtOnce = doc.payments.some((payment) => time(payment.created_at) === time(doc.created_at));
  if (doc.type === 'invoice' && doc.status === 'issued' && Number(doc.owed) === 0 && paidAtOnce) return t('Paid on the spot');
  return t(TYPE_NAMES[doc.type]);
}

/** A number or a name that never breaks inside "FA 2026/0042". */
const unbroken = (doc: Pick<ShopDocument, 'type' | 'year' | 'number'>, text = documentNumber(doc)) =>
  text.replace(documentNumber(doc), documentNumber(doc).replace(' ', '\u00a0'));

const time = (iso: string) => new Date(iso).getTime();

export interface HistoryEvent {
  key: string;
  text: string;
  date: string;
  /** The other document this line is about. */
  to?: string;
  payment?: Payment;
}

/** French needs "Créée" for these. */
const FEMININE: DocumentType[] = ['invoice', 'order', 'proforma'];
const FROM: Record<DocumentType, string> = {
  quote: 'from quote {number}',
  proforma: 'from proforma {number}',
  order: 'from order {number}',
  invoice: 'from invoice {number}',
  delivery_note: 'from delivery note {number}',
  transport_note: 'from transport note {number}',
  credit_note: 'from credit note {number}',
};

/** Everything that happened to a document, oldest first. */
export function documentHistory(doc: DocumentWithDetails, linked: ShopDocument[]): HistoryEvent[] {
  const source = linked.find((other) => other.id === doc.source_id);
  const feminine = FEMININE.includes(doc.type);
  const from = source && t(FROM[source.type], { number: unbroken(source) });
  const events: HistoryEvent[] = [
    {
      key: 'created',
      date: doc.created_at,
      to: source?.id,
      text: from ? (feminine ? t('Made {from}', { from }) : t('Created {from}', { from })) : feminine ? t('Made') : t('Created'),
    },
  ];

  for (const other of linked) {
    if (other.id === doc.source_id) continue;
    const name = unbroken(other, documentName(other));
    if (other.source_id === doc.id) {
      const text = FEMININE.includes(other.type) ? t('{document} made', { document: name }) : t('{document} created', { document: name });
      events.push({ key: other.id, date: other.created_at, to: other.id, text });
    } else if (other.id === doc.invoice_id) {
      events.push({ key: other.id, date: other.created_at, to: other.id, text: t('Charged on: {document}', { document: name }) });
    } else {
      // A delivery note this invoice charges for.
      events.push({ key: other.id, date: doc.created_at, to: other.id, text: t('Document charged: {document}', { document: name }) });
    }
  }

  if (doc.document_items.some((item) => item.product_id)) {
    if (doc.type === 'invoice') events.push({ key: 'stock', date: doc.created_at, text: t('Goods taken out of stock') });
    if (doc.type === 'credit_note') events.push({ key: 'stock', date: doc.created_at, text: t('Goods put back in stock') });
  }
  for (const payment of doc.payments) events.push({ key: payment.id, date: payment.created_at, text: '', payment });
  for (const reminder of doc.reminders) events.push({ key: reminder.id, date: reminder.created_at, text: t('Reminder sent on WhatsApp') });

  return events.sort((a, b) => time(a.date) - time(b.date));
}

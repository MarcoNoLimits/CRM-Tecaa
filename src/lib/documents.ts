import { parseISO } from 'date-fns';
import type { DocumentItem, DocumentType, DocumentWithDetails, Org, PaymentMethod, ShopDocument } from '../types/schema';
import { amount, format, formatNumber, money } from './format';
import { getLanguage, t } from './i18n';

export const METHOD_NAMES: Record<PaymentMethod, string> = {
  cash: 'Cash',
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  card: 'Card',
  transfer: 'Bank transfer',
};

export const fullName = (person: { first_name: string; last_name: string }) =>
  `${person.first_name} ${person.last_name}`.trim();

export const quantity = (value: number) => formatNumber(value, 3);

export const TYPE_NAMES: Record<DocumentType, string> = {
  quote: 'Quote',
  proforma: 'Proforma',
  order: 'Order',
  invoice: 'Invoice',
  delivery_note: 'Delivery note',
  transport_note: 'Transport note',
  credit_note: 'Credit note',
};

const PREFIXES: Record<DocumentType, { en: string; fr: string }> = {
  quote: { en: 'QT', fr: 'DV' },
  proforma: { en: 'PF', fr: 'PF' },
  order: { en: 'OR', fr: 'CO' },
  invoice: { en: 'INV', fr: 'FA' },
  delivery_note: { en: 'DN', fr: 'BL' },
  transport_note: { en: 'TN', fr: 'BT' },
  credit_note: { en: 'CN', fr: 'AV' },
};

/** "FA 2026/0042" */
export const documentNumber = (doc: Pick<ShopDocument, 'type' | 'year' | 'number'>) =>
  `${PREFIXES[doc.type][getLanguage()]} ${doc.year}/${String(doc.number).padStart(4, '0')}`;

export const documentName = (doc: Pick<ShopDocument, 'type' | 'year' | 'number'>) =>
  `${t(TYPE_NAMES[doc.type])} ${documentNumber(doc)}`;

/** Prices include tax, so the tax is taken out of the total rather than added. */
export function taxBreakdown(total: number, rate: number) {
  const base = Math.round((total / (1 + rate / 100)) * 100) / 100;
  return { base, tax: Math.round((total - base) * 100) / 100 };
}

/** Delivery and transport notes travel with the goods, so they say nothing about money. */
export const hasPrices = (doc: Pick<ShopDocument, 'type'>) => doc.type !== 'delivery_note' && doc.type !== 'transport_note';

/** "1er décembre 2026": on paper the year is always written. */
export function paperDate(value: string): string {
  const text = format(parseISO(value), 'MMMM d, yyyy');
  return getLanguage() === 'fr' ? text.replace(/^1 /, '1er ') : text;
}

/** A credit note takes money back, so its amounts are below zero wherever they are shown. */
export const signed = (doc: Pick<ShopDocument, 'type'>, value: number | string) => (doc.type === 'credit_note' ? 0 - Number(value) : Number(value));
/** "−6 500": what a document or one of its lines comes to, without the currency. */
export const signedAmount = (doc: Pick<ShopDocument, 'type'>, value: number | string) => amount(signed(doc, value));

export const labelled = (label: string, value: string) => t('{label}: {value}', { label, value });

/** The discount of a line as it was typed: "5 %" or "1 000 FCFA". Empty when there is none. */
export function lineDiscount(item: Pick<DocumentItem, 'discount' | 'discount_value' | 'discount_unit'>): string {
  if (!(Number(item.discount) > 0)) return '';
  return item.discount_unit === 'percent' ? t('{rate}%', { rate: formatNumber(item.discount_value, 2) }) : money(item.discount);
}

export interface PaperRow {
  label: string;
  value: string;
}

/** Dates and delivery details written under the document's title. */
export function documentDetails(doc: ShopDocument): PaperRow[] {
  const dueLabel =
    doc.type === 'invoice' ? t('Pay by') : doc.type === 'quote' || doc.type === 'proforma' ? t('Valid until') : t('Delivery date');
  return [
    { label: dueLabel, value: doc.due_date ? paperDate(doc.due_date) : '' },
    { label: t('Deliver to'), value: doc.deliver_to ?? '' },
    { label: t('Vehicle'), value: doc.vehicle ?? '' },
    { label: t('Route'), value: doc.route ?? '' },
  ].filter((row) => row.value);
}

export interface DocumentSums {
  /** Before discounts, then the discounts. Empty when there are none. */
  before: PaperRow[];
  total: string;
  /** One line: prices already include the tax. Null when the rate is 0. */
  tax: PaperRow | null;
  /** What came in, one line per payment method. */
  paid: PaperRow[];
  /** What is left to pay. Null when nothing is. */
  owed: string | null;
}

/** The amounts under the lines, the same on the PDF and the receipt. Null on documents without prices. */
export function documentSums(doc: Pick<DocumentWithDetails, 'type' | 'gross' | 'total' | 'tax_rate' | 'owed' | 'payments'>): DocumentSums | null {
  if (!hasPrices(doc)) return null;
  const total = Number(doc.total);
  const rate = Number(doc.tax_rate);
  const discounts = Number(doc.gross) - total;
  const methods = new Map<PaymentMethod, number>();
  for (const payment of doc.payments) methods.set(payment.method, (methods.get(payment.method) ?? 0) + Number(payment.amount));
  return {
    before:
      discounts > 0
        ? [
            { label: t('Before discounts'), value: money(signed(doc, doc.gross)) },
            { label: t('Discounts'), value: money(signed(doc, -discounts)) },
          ]
        : [],
    total: money(signed(doc, total)),
    tax:
      rate > 0
        ? { label: t('including tax ({rate}%)', { rate: formatNumber(rate, 2) }), value: money(signed(doc, taxBreakdown(total, rate).tax)) }
        : null,
    paid: [...methods].map(([method, paid]) => ({ label: labelled(t('Paid'), t(METHOD_NAMES[method])), value: money(paid) })),
    owed: Number(doc.owed) > 0 ? money(doc.owed) : null,
  };
}

/**
 * WhatsApp shows non-breaking spaces oddly on some phones, so messages only have plain ones.
 * `false` leaves a line out; empty lines never pile up.
 */
const plain = (lines: Array<string | false>) =>
  lines
    .filter((line): line is string => line !== false)
    .join('\n')
    .replace(/[\u00a0\u202f\u2009]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** WhatsApp refuses links that are too long, and nobody reads 100 lines in a chat. The PDF has them all. */
const MAX_LINES = 30;

export function documentText(doc: DocumentWithDetails, org: Org): string {
  const sums = documentSums(doc);
  const items = doc.document_items;
  const shown = items.length > MAX_LINES ? items.slice(0, MAX_LINES - 1) : items;
  const hidden = items.length - shown.length;
  const due = doc.due_date && paperDate(doc.due_date);
  const written = ({ label, value }: PaperRow) => labelled(label, value);

  return plain([
    `*${org.name}*`,
    documentName(doc),
    paperDate(doc.created_at),
    doc.status === 'cancelled' && `*${t('Cancelled')}*`,
    '',
    ...shown.map((item) => {
      const name = `${quantity(item.quantity)} × ${item.name}`;
      if (!sums) return name;
      const discount = lineDiscount(item);
      return labelled(name, money(signed(doc, item.total))) + (discount && ` (${t('discount {discount}', { discount })})`);
    }),
    hidden > 0 && t('and {count} more line|and {count} more lines', { count: hidden }),
    '',
    ...(sums
      ? [
          ...sums.before.map(written),
          `*${labelled(t('Total'), sums.total)}*`,
          Number(doc.paid) > 0 && labelled(t('Paid'), money(doc.paid)),
          sums.owed !== null && `*${labelled(t('Still to pay'), sums.owed)}*`,
          sums.owed !== null && Boolean(due) && t('Due {date}', { date: due as string }),
          (doc.type === 'quote' || doc.type === 'proforma') && Boolean(due) && t('Valid until {date}', { date: due as string }),
        ]
      : documentDetails(doc).map(written)),
    '',
    org.receipt_note || t('Thank you, see you soon'),
  ]);
}

export function reminderText(name: string, owed: number, org: Org): string {
  return plain([
    t('Hello {name},', { name }),
    '',
    t('You still have {amount} to pay at {shop}.', { amount: money(owed), shop: org.name }),
    t('You can come by the shop or pay by mobile money.'),
    '',
    t('Thank you'),
  ]);
}

const digitsOf = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').replace(/^00(?!0)/, '');
/** Whether WhatsApp can open a chat with this number. */
export const canReceive = (phone: string | null | undefined) => digitsOf(phone).length >= 8 && !digitsOf(phone).startsWith('0');

/**
 * Opens WhatsApp with the message ready. Without a usable number WhatsApp asks who
 * to send it to, which is also what happens with the demo's made-up numbers.
 */
export function whatsappLink(phone: string | null | undefined, text: string): string {
  const digits = digitsOf(phone);
  const usable = canReceive(phone);
  // Eight digits is a number typed the local way, without Mali's 223 in front.
  const full = digits.length === 8 ? `223${digits}` : digits;
  return `https://wa.me/${usable ? full : ''}?text=${encodeURIComponent(text)}`;
}

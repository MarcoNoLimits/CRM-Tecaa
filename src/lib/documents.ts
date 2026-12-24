import type { DocumentType, DocumentWithDetails, Org, PaymentMethod, ShopDocument } from '../types/schema';
import { format, formatNumber, money } from './format';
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

/** WhatsApp needs plain spaces, not the non-breaking ones used on screen. */
const plain = (lines: Array<string | null | false>) =>
  lines
    .filter((line): line is string => line !== null && line !== false)
    .join('\n')
    .replace(/\u00a0/g, ' ');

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

export function documentText(doc: DocumentWithDetails, org: Org): string {
  return plain([
    `*${org.name}*`,
    documentName(doc),
    format(new Date(doc.created_at), 'dd/MM/yyyy'),
    '',
    ...doc.document_items.map(
      (item) => `${quantity(item.quantity)} x ${item.name}: ${money(item.total)}`,
    ),
    '',
    doc.discount > 0 && `${t('Discount')}: ${money(doc.discount)}`,
    `*${t('Total')}: ${money(doc.total)}*`,
    doc.owed > 0 && doc.paid > 0 && `${t('Paid')}: ${money(doc.paid)}`,
    doc.owed > 0 && `${t('Still to pay')}: ${money(doc.owed)}`,
    '',
    org.receipt_note || t('Thank you, see you soon'),
  ]);
}

export function reminderText(name: string, owed: number, org: Org): string {
  return plain([
    t('Hello {name},', { name }),
    '',
    t('You still have {amount} to pay at {shop}.', { amount: money(owed), shop: org.name }),
    '',
    t('You can come by the shop or pay by mobile money.'),
    '',
    t('Thank you'),
  ]);
}

/**
 * Opens WhatsApp with the message ready. Without a usable number WhatsApp asks who
 * to send it to, which is also what happens with the demo's made-up numbers.
 */
export function whatsappLink(phone: string | null | undefined, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^00(?!0)/, '');
  const usable = digits.length >= 8 && !digits.startsWith('0');
  return `https://wa.me/${usable ? digits : ''}?text=${encodeURIComponent(text)}`;
}

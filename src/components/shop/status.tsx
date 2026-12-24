import { daysLate, shortDate } from '../../lib/dates';
import { t } from '../../lib/i18n';
import type { Product, ShopDocument } from '../../types/schema';
import { Tag, type Tone } from '../ui/tag';

/** What to write about money that is owed: late, due tomorrow, due later. */
export function dueStatus(dueDate: string | null): { tone: Tone; text: string } {
  if (!dueDate) return { tone: 'amber', text: t('Not due yet') };
  const late = daysLate(dueDate);
  if (late > 0) return { tone: 'red', text: t('{count} day late|{count} days late', { count: late }) };
  if (late === 0) return { tone: 'amber', text: t('Due today') };
  if (late === -1) return { tone: 'amber', text: t('Due tomorrow') };
  return { tone: 'amber', text: t('Due {date}', { date: shortDate(dueDate) }) };
}

/** The one status a document shows, in every list and on its page. */
export function documentStatus(doc: Pick<ShopDocument, 'type' | 'status' | 'owed' | 'due_date'>): { tone: Tone; text: string } {
  if (doc.type === 'credit_note') return { tone: 'green', text: t('Refunded') };
  if (doc.status === 'cancelled') return { tone: 'grey', text: t('Cancelled') };
  if (doc.status === 'invoiced') return { tone: 'green', text: t('Invoiced') };
  if (doc.type === 'invoice') return doc.owed > 0 ? dueStatus(doc.due_date) : { tone: 'green', text: t('Paid in full') };
  if (doc.type === 'quote' || doc.type === 'proforma') return { tone: 'purple', text: t('Sent') };
  return { tone: 'amber', text: t('Not invoiced') };
}

export function DocumentStatus({ doc }: { doc: Parameters<typeof documentStatus>[0] }) {
  const { tone, text } = documentStatus(doc);
  return <Tag tone={tone}>{text}</Tag>;
}

export const stockLevel = (product: Pick<Product, 'stock' | 'low_stock'>) =>
  product.stock <= 0 ? 'out' : product.stock <= product.low_stock ? 'low' : 'ok';

export function StockTag({ product }: { product: Pick<Product, 'stock' | 'low_stock'> }) {
  const level = stockLevel(product);
  if (level === 'out') return <Tag tone="red">{t('Out of stock')}</Tag>;
  if (level === 'low') return <Tag tone="amber">{t('Low stock')}</Tag>;
  return <Tag tone="green">{t('In stock')}</Tag>;
}

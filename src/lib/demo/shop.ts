import type { DocumentItem, DocumentType, PaymentMethod, ShopDocument, ShopSummary } from '../../types/schema';
import type { DemoData } from './data';

// The demo's version of the functions in supabase/migrations/0005_shop.sql.
// Each checks everything before changing anything, as a database transaction would.

type Args = Record<string, any>;

function nextNumber(data: DemoData, type: DocumentType, year: number) {
  return Math.max(0, ...data.documents.filter((d) => d.type === type && d.year === year).map((d) => d.number)) + 1;
}

function moveStock(data: DemoData, productId: string, change: number, reason: 'sale' | 'refund' | 'restock' | 'correction', documentId: string | null) {
  data.products = data.products.map((p) => (p.id === productId ? { ...p, stock: p.stock + change } : p));
  data.stock_movements.push({
    id: crypto.randomUUID(),
    product_id: productId,
    document_id: documentId,
    change,
    reason,
    created_at: new Date().toISOString(),
  });
}

function change(data: DemoData, id: string, values: Partial<ShopDocument>) {
  data.documents = data.documents.map((doc) => {
    if (doc.id !== id) return doc;
    const next = { ...doc, ...values };
    return { ...next, owed: next.type === 'invoice' && next.status === 'issued' ? next.total - next.paid : 0 };
  });
}

function createDocument(data: DemoData, args: Args): string {
  const type = args.p_type as DocumentType;
  const items = args.p_items as Array<Pick<DocumentItem, 'product_id' | 'name' | 'quantity' | 'unit_price'>>;
  const paid = args.p_paid ?? 0;
  const discount = args.p_discount ?? 0;
  const contact = data.contacts.find((c) => c.id === args.p_contact);
  const company = data.companies.find((c) => c.id === args.p_company);
  const customer = [company?.name, contact && `${contact.first_name} ${contact.last_name}`.trim()].filter(Boolean).join(', ') || null;
  const total = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) - discount;
  const source = data.documents.find((d) => d.id === args.p_source);

  if (items.length === 0) throw new Error('The document is empty');
  if (total < 0) throw new Error('The discount is larger than the total');
  if (paid < 0 || paid > total) throw new Error('Invalid amount paid');
  if (!customer && (type !== 'invoice' || paid < total)) throw new Error('Choose a customer');
  const invoicing = type === 'invoice' && (source?.type === 'quote' || source?.type === 'proforma') ? source : null;
  if (invoicing && invoicing.status !== 'issued') throw new Error('This document was already invoiced');

  const id = crypto.randomUUID();
  const now = new Date();
  data.documents.push({
    id,
    type,
    year: now.getFullYear(),
    number: nextNumber(data, type, now.getFullYear()),
    source_id: args.p_source ?? null,
    deal_id: args.p_deal ?? null,
    contact_id: contact?.id ?? null,
    company_id: company?.id ?? null,
    customer_name: customer,
    due_date: args.p_due_date ?? null,
    notes: args.p_notes?.trim() || null,
    discount,
    tax_rate: data.orgs[0].tax_rate,
    total,
    paid,
    owed: type === 'invoice' ? total - paid : 0,
    status: 'issued',
    created_at: now.toISOString(),
  });
  items.forEach((item, index) => {
    const product = data.products.find((p) => p.id === item.product_id);
    data.document_items.push({
      id: crypto.randomUUID(),
      document_id: id,
      position: index + 1,
      product_id: product?.id ?? null,
      name: item.name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      unit_cost: product?.cost ?? 0,
    });
    if (type === 'invoice' && product) moveStock(data, product.id, -item.quantity, 'sale', id);
  });
  if (paid > 0) pay(data, id, args.p_method, paid);
  if (invoicing) change(data, invoicing.id, { status: 'invoiced' });
  return id;
}

function pay(data: DemoData, documentId: string, method: PaymentMethod, amount: number) {
  data.payments.push({
    id: crypto.randomUUID(),
    document_id: documentId,
    method,
    amount,
    created_at: new Date().toISOString(),
  });
}

function cancelInvoice(data: DemoData, args: Args): string {
  const invoice = data.documents.find((d) => d.id === args.p_document && d.type === 'invoice' && d.status === 'issued');
  if (!invoice) throw new Error('This invoice is already cancelled');
  const id = crypto.randomUUID();
  const now = new Date();
  change(data, invoice.id, { status: 'cancelled' });
  data.documents.push({
    ...invoice,
    id,
    type: 'credit_note',
    year: now.getFullYear(),
    number: nextNumber(data, 'credit_note', now.getFullYear()),
    source_id: invoice.id,
    deal_id: null,
    due_date: null,
    notes: args.p_reason?.trim() || null,
    paid: 0,
    owed: 0,
    status: 'issued',
    created_at: now.toISOString(),
  });
  for (const item of data.document_items.filter((i) => i.document_id === invoice.id)) {
    data.document_items.push({ ...item, id: crypto.randomUUID(), document_id: id });
    if (item.product_id) moveStock(data, item.product_id, item.quantity, 'refund', id);
  }
  return id;
}

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function summary(data: DemoData, count: number): ShopSummary {
  const days = Array.from({ length: count }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (count - 1 - i));
    return { day: localDay(date), total: 0, sales: 0, profit: 0 };
  });
  const byDay = new Map(days.map((day) => [day.day, day]));
  const recent = new Set<string>();
  for (const doc of data.documents) {
    const day = doc.type === 'invoice' && doc.status === 'issued' && byDay.get(localDay(new Date(doc.created_at)));
    if (!day) continue;
    recent.add(doc.id);
    day.total += doc.total;
    day.profit += doc.total;
    day.sales += 1;
  }
  const sold = new Map<string, { name: string; quantity: number; total: number }>();
  const dates = new Map(data.documents.map((doc) => [doc.id, localDay(new Date(doc.created_at))]));
  for (const item of data.document_items) {
    if (!recent.has(item.document_id)) continue;
    byDay.get(dates.get(item.document_id)!)!.profit -= item.quantity * item.unit_cost;
    const entry = sold.get(item.name) ?? { name: item.name, quantity: 0, total: 0 };
    entry.quantity += item.quantity;
    entry.total += item.quantity * item.unit_price;
    sold.set(item.name, entry);
  }
  const unpaid = data.documents.filter((doc) => doc.owed > 0);
  return {
    days,
    owed: unpaid.reduce((sum, doc) => sum + doc.owed, 0),
    unpaid: unpaid.length,
    low_stock: data.products.filter((p) => p.stock <= p.low_stock).length,
    top: [...sold.values()].sort((a, b) => b.total - a.total).slice(0, 5),
  };
}

export function runShopFunction(data: DemoData, name: string, args: Args): unknown {
  switch (name) {
    case 'create_document':
      return createDocument(data, args);
    case 'cancel_invoice':
      return cancelInvoice(data, args);
    case 'add_payment': {
      const doc = data.documents.find((d) => d.id === args.p_document);
      if (!doc || !(args.p_amount > 0) || args.p_amount > doc.owed) throw new Error('This payment is more than what is owed');
      change(data, doc.id, { paid: doc.paid + args.p_amount });
      pay(data, doc.id, args.p_method, args.p_amount);
      return null;
    }
    case 'change_payment_method':
      data.payments = data.payments.map((p) => (p.id === args.p_payment ? { ...p, method: args.p_method } : p));
      return null;
    case 'adjust_stock':
      moveStock(data, args.p_product, args.p_change, args.p_reason, null);
      return null;
    case 'shop_summary':
      return summary(data, args.p_days);
    default:
      throw new Error(`The demo has no function called ${name}`);
  }
}

import type {
  CashDay,
  Debts,
  DocumentType,
  PaymentMethod,
  Product,
  ShopDocument,
  ShopReport,
  ShopSummary,
  StockMovement,
} from '../../types/schema';
import { documentTotals, nextReference, roundMoney } from '../pricing';
import type { DemoData } from './data';

// The demo's version of the functions in supabase/migrations/0005_shop.sql and 0006_design_crm.sql.
// parity.test.ts runs both and compares them: change the two together.

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'orange_money', 'moov_money', 'wave', 'card', 'transfer'];

// biome-ignore lint/suspicious/noExplicitAny: arguments arrive as they do over the network
type Args = Record<string, any>;

/** The sample data is made with these functions too, at past dates and with fixed ids. */
export interface Clock {
  now: Date;
  id: () => string;
}
const live = (): Clock => ({ now: new Date(), id: () => crypto.randomUUID() });

export const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return localDay(next);
};
const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);
const cents = (value: number) => roundMoney(value, 'EUR');
const thousandths = (value: number) => Number(value.toFixed(3));
const text = (value: unknown) => String(value ?? '').trim() || null;
const isSale = (doc: ShopDocument) => doc.type === 'invoice' && doc.status === 'issued';
const canBeCharged = (type: DocumentType) => type !== 'invoice' && type !== 'credit_note';
const isNote = (type: DocumentType) => type === 'delivery_note' || type === 'transport_note';
const isMethod = (method: unknown): method is PaymentMethod => PAYMENT_METHODS.includes(method as PaymentMethod);

function nextNumber(rows: Array<{ year: number; number: number }>, year: number) {
  return Math.max(0, ...rows.filter((row) => row.year === year).map((row) => row.number)) + 1;
}

/** What the set_reference trigger and the unique indexes do when a product is saved. */
export function checkProduct(data: DemoData, product: Product): Product {
  const others = data.products.filter((p) => p.id !== product.id);
  const reference = text(product.reference)?.toUpperCase() ?? nextReference(product.name, others.map((p) => p.reference));
  if (others.some((p) => p.reference === reference || (product.barcode && p.barcode === product.barcode))) {
    throw new Error('Two products have the same reference or barcode');
  }
  return { ...product, reference };
}

function moveStock(
  data: DemoData,
  clock: Clock,
  productId: string,
  change: number,
  reason: StockMovement['reason'],
  link: { document_id?: string; delivery_id?: string; note?: string | null } = {},
  id = clock.id(),
) {
  const product = data.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found');
  const stock = thousandths(product.stock + change);
  data.products = data.products.map((p) => (p.id === productId ? { ...p, stock } : p));
  data.stock_movements.push({
    id,
    product_id: productId,
    document_id: link.document_id ?? null,
    delivery_id: link.delivery_id ?? null,
    change,
    reason,
    note: text(link.note),
    stock_after: stock,
    created_at: clock.now.toISOString(),
  });
  return stock;
}

function change(data: DemoData, id: string, values: Partial<ShopDocument>) {
  data.documents = data.documents.map((doc) => {
    if (doc.id !== id) return doc;
    const next = { ...doc, ...values };
    return { ...next, owed: isSale(next) ? cents(next.total - next.paid) : 0 };
  });
}

/** What the browser sent, to tell a retry from another sale with the same id. */
const fingerprint = (args: Args) => JSON.stringify(Object.entries(args).filter(([, value]) => value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));

// ── What is left to charge ──────────────────────────────────────────────────────
// The same rules as left_to_charge() and the functions around it: see the explanation in 0006_design_crm.sql.

const goods = (item: { product_id: string | null; name: string }) => item.product_id ?? item.name.trim();
const holderOf = (doc: ShopDocument) => doc.origin_id ?? doc.id;

/** A document's lines added up, with each product once. */
function heldBy(data: DemoData, id: string) {
  const held = new Map<string, { product_id: string | null; name: string; quantity: number }>();
  for (const item of data.document_items) {
    if (item.document_id !== id) continue;
    const name = item.name.trim();
    const entry = held.get(goods(item)) ?? { product_id: item.product_id, name, quantity: 0 };
    held.set(goods(item), { ...entry, name: name < entry.name ? name : entry.name, quantity: thousandths(entry.quantity + item.quantity) });
  }
  return held;
}

/** The charges of invoices that were not cancelled. */
function liveCharges(data: DemoData) {
  const invoices = new Map(data.documents.filter(isSale).map((doc) => [doc.id, doc]));
  return data.document_charges.flatMap((charge) => {
    const invoice = invoices.get(charge.invoice_id);
    return invoice ? [{ ...charge, invoice }] : [];
  });
}

/** What this document's goods come from, up to the first quote, and everything made from it before the invoice. */
function familyOf(data: DemoData, doc: ShopDocument): Set<string> {
  const papers = data.documents.filter((d) => canBeCharged(d.type));
  const up = new Set([holderOf(doc)]);
  const down = new Set(up);
  for (let grown = true; grown; ) {
    const before = up.size + down.size;
    for (const paper of papers) {
      if (up.has(paper.id) && papers.some((d) => d.id === paper.source_id)) up.add(paper.source_id as string);
      if (down.has(paper.source_id ?? '') || down.has(paper.origin_id ?? '')) down.add(paper.id);
    }
    grown = up.size + down.size > before;
  }
  return new Set([...up, ...down]);
}

/** Notes made from one another are for the same goods. */
function twinsOf(data: DemoData, note: ShopDocument): ShopDocument[] {
  const twins = new Map([[note.id, note]]);
  for (let size = 0; size < twins.size; ) {
    size = twins.size;
    for (const doc of data.documents) {
      if (isNote(doc.type) && (twins.has(doc.source_id ?? '') || [...twins.values()].some((twin) => twin.source_id === doc.id))) twins.set(doc.id, doc);
    }
  }
  return [...twins.values()];
}

interface Left {
  document_id: string;
  product_id: string | null;
  name: string;
  goods: string;
  held: number;
  quantity: number;
}

function leftToCharge(data: DemoData, ids: string[]): Left[] {
  const charges = liveCharges(data);
  const charged = (documents: Set<string>) => charges.some((charge) => documents.has(charge.document_id));
  const before = new Set<string>();
  const left: Left[] = [];
  for (const id of new Set(ids)) {
    const doc = data.documents.find((d) => d.id === id);
    if (!doc) continue;
    const holder = holderOf(doc);
    const family = familyOf(data, doc);
    let closed: boolean;
    if (isNote(doc.type)) {
      const twins = twinsOf(data, doc);
      closed =
        twins.some((twin) => before.has(twin.id)) ||
        (holder !== doc.id && before.has(holder)) ||
        charged(new Set(twins.map((twin) => twin.id))) ||
        twins.some((twin) => {
          const source = data.documents.find((d) => d.id === twin.source_id && d.type === 'invoice');
          return source && (isSale(source) || (!twin.origin_id && data.document_charges.some((charge) => charge.invoice_id === source.id)));
        }) ||
        (holder !== doc.id && charged(new Set([holder])) && leftToCharge(data, [holder]).every((line) => line.quantity === 0));
    } else {
      closed = doc.type !== 'order' && ([...family].some((member) => before.has(member)) || charged(family));
    }
    for (const [key, item] of heldBy(data, id)) {
      let limit = item.quantity;
      if (isNote(doc.type)) {
        const brought = new Map<string, number>([['holder', heldBy(data, holder).get(key)?.quantity ?? 0]]);
        for (const note of data.documents.filter((d) => d.origin_id === holder)) {
          brought.set(note.type, (brought.get(note.type) ?? 0) + (heldBy(data, note.id).get(key)?.quantity ?? 0));
        }
        limit = Math.max(...brought.values());
      }
      const used =
        sum(charges.filter((charge) => family.has(charge.document_id) && goods(charge) === key), (charge) => charge.quantity) +
        sum(left.filter((line) => family.has(line.document_id) && line.goods === key), (line) => line.quantity);
      const quantity = closed ? 0 : Math.max(0, thousandths(Math.min(item.quantity, limit - used)));
      left.push({ document_id: id, product_id: item.product_id, name: item.name, goods: key, held: item.quantity, quantity });
    }
    before.add(id);
  }
  return left;
}

/** Sets 'invoiced' on the documents with nothing left to charge, and opens those that have something left again. */
function markCharged(data: DemoData, ids: Iterable<string>) {
  for (const id of new Set(ids)) {
    const doc = data.documents.find((d) => d.id === id);
    if (!doc || !canBeCharged(doc.type)) continue;
    const alive = (invoiceId: string | null) => data.documents.some((d) => d.id === invoiceId && isSale(d));
    if (leftToCharge(data, [id]).some((line) => line.quantity > 0)) {
      if (doc.status !== 'issued') change(data, id, { status: 'issued', invoice_id: null });
    } else if (doc.status === 'issued' || !alive(doc.invoice_id)) {
      const family = familyOf(data, doc);
      const latest = liveCharges(data)
        .filter((charge) => family.has(charge.document_id))
        .sort((a, b) => b.invoice.year - a.invoice.year || b.invoice.number - a.invoice.number)[0];
      const invoice_id = isNote(doc.type) && alive(doc.source_id) ? doc.source_id : (latest?.invoice_id ?? data.documents.find((d) => d.id === doc.source_id)?.invoice_id ?? doc.invoice_id);
      change(data, id, { status: 'invoiced', invoice_id });
    }
  }
}

function leftOn(data: DemoData, ids: string[], type: DocumentType) {
  if (ids.some((id) => !data.documents.some((d) => d.id === id))) throw new Error('Document not found');
  const answer = ({ document_id, product_id, name, quantity }: Left) => ({ document_id, product_id, name, quantity });
  if (type === 'invoice') return leftToCharge(data, ids).map(answer);
  const doc = data.documents.find((d) => d.id === ids[0]);
  if (!doc) return [];
  const chargedBy = (invoice: string, id: string | null) => data.document_charges.some((c) => c.invoice_id === invoice && c.document_id === id);
  const family = familyOf(data, doc);
  const brought = data.documents.filter((note) => {
    if (note.type !== type) return false;
    if (doc.type !== 'invoice') return !isNote(doc.type) && canBeCharged(doc.type) && family.has(note.id);
    if (note.source_id === doc.id || chargedBy(doc.id, note.id)) return true;
    // Delivered on the order this invoice charged for, and not charged on another one.
    const elsewhere =
      liveCharges(data).some((c) => c.document_id === note.id && c.invoice_id !== doc.id) ||
      data.documents.some((d) => d.id === note.source_id && d.type === 'invoice');
    return chargedBy(doc.id, note.origin_id ?? null) && !elsewhere;
  });
  return [...heldBy(data, doc.id)].map(([key, item]) => ({
    document_id: doc.id,
    product_id: item.product_id,
    name: item.name,
    quantity: Math.max(0, thousandths(item.quantity - sum(brought, (note) => heldBy(data, note.id).get(key)?.quantity ?? 0))),
  }));
}

// ── Documents ───────────────────────────────────────────────────────────────────

export function createDocument(data: DemoData, args: Args, clock: Clock = live()): string {
  const sent = fingerprint(args);
  const before = args.p_id && data.documents.find((d) => d.id === args.p_id);
  if (before) {
    if (before.sent !== sent) throw new Error('This document was already saved with other contents');
    return args.p_id;
  }

  const type = args.p_type as DocumentType;
  // Quantities have 3 decimals and prices 2, as in the database's columns.
  const items = ((args.p_items ?? []) as Args[]).map((item) => ({
    ...item,
    quantity: thousandths(Number(item.quantity)),
    unit_price: cents(Number(item.unit_price ?? Number.NaN)),
    discount: cents(item.discount ?? 0),
  })) as Args[];
  const discount = cents(args.p_discount ?? 0);
  const paid = args.p_paid ?? 0;
  const { currency, tax_rate } = data.orgs[0];
  if (!['quote', 'proforma', 'order', 'invoice', 'delivery_note', 'transport_note'].includes(type)) throw new Error('Unknown document type');

  const contact = data.contacts.find((c) => c.id === args.p_contact);
  const company = data.companies.find((c) => c.id === args.p_company);
  if ((args.p_contact && !contact) || (args.p_company && !company)) throw new Error('Customer not found');
  const customer = [company?.name, contact && `${contact.first_name} ${contact.last_name}`.trim()].filter(Boolean).join(', ') || null;

  if (args.p_deal && !data.deals.some((d) => d.id === args.p_deal)) throw new Error('Lead not found');

  const source = data.documents.find((d) => d.id === args.p_source);
  if (args.p_source && !source) throw new Error('Document not found');
  const charged = new Set<string>(args.p_sources ?? []);
  if (type === 'invoice' && source && canBeCharged(source.type)) charged.add(source.id);
  const sources = data.documents.filter((d) => charged.has(d.id));
  if (charged.size > 0) {
    if (type !== 'invoice' || sources.length < charged.size || !sources.every((d) => canBeCharged(d.type))) throw new Error('Document not found');
    if (sources.some((d) => d.status !== 'issued')) throw new Error('This document was already invoiced');
    if (
      sources.some(
        (d) => args.p_sources?.includes(d.id) && (d.contact_id !== (args.p_contact ?? null) || d.company_id !== (args.p_company ?? null)),
      )
    ) {
      throw new Error('These documents are for different customers');
    }
  }

  if (items.length === 0) throw new Error('The document is empty');
  for (const item of items) {
    if (!(item.quantity > 0) || !(item.unit_price >= 0)) throw new Error('Invalid amount');
    if (!item.product_id && !text(item.name)) throw new Error('A line has no name or no price');
  }
  const totals = documentTotals(items as never, discount, args.p_discount_unit ?? 'amount', currency);
  if (totals.error) throw new Error(totals.error);
  const { total } = totals;
  if (type !== 'invoice' && paid !== 0) throw new Error('Only invoices can be paid');
  if (paid < 0 || paid > total || paid !== roundMoney(paid, currency)) throw new Error('Invalid amount paid');
  if (paid > 0 && !isMethod(args.p_method)) throw new Error('Choose a payment method');
  if (!customer && (type !== 'invoice' || paid < total)) throw new Error('Choose a customer');

  let due: string | null = args.p_due_date ?? null;
  if (type === 'invoice' && paid < total) {
    due ??= addDays(clock.now, contact?.payment_days ?? company?.payment_days ?? 0);
    const over = (limit: number | null | undefined, mine: (doc: ShopDocument) => boolean) =>
      limit != null && cents(total - paid + sum(data.documents.filter(mine), (d) => d.owed)) > limit;
    if (
      (contact && over(contact.credit_limit, (d) => d.contact_id === contact.id)) ||
      (company && over(company.credit_limit, (d) => d.company_id === company.id))
    ) {
      throw new Error('This goes over the credit limit');
    }
  }

  const id = args.p_id ?? clock.id();
  const year = clock.now.getFullYear();
  let origin: string | null = null;
  if (isNote(type) && source?.type === 'invoice') {
    // The goods of the order the invoice charged for, when there is only one.
    const holders = new Set(
      data.document_charges
        .filter((charge) => charge.invoice_id === source.id)
        .map((charge) => holderOf(data.documents.find((d) => d.id === charge.document_id) as ShopDocument)),
    );
    if (holders.size === 1) [origin] = holders;
  } else if (isNote(type) && source && source.type !== 'credit_note') origin = holderOf(source);
  data.documents.push({
    id,
    type,
    year,
    number: nextNumber(data.documents.filter((d) => d.type === type), year),
    source_id: args.p_source ?? null,
    deal_id: args.p_deal ?? null,
    contact_id: contact?.id ?? null,
    company_id: company?.id ?? null,
    customer_name: customer,
    due_date: due,
    notes: text(args.p_notes),
    gross: totals.gross,
    discount: totals.discount,
    discount_value: discount,
    discount_unit: args.p_discount_unit ?? 'amount',
    tax_rate,
    total,
    paid,
    owed: type === 'invoice' ? cents(total - paid) : 0,
    deliver_to: text(args.p_deliver_to),
    vehicle: text(args.p_vehicle),
    route: text(args.p_route),
    status: 'issued',
    invoice_id: null,
    origin_id: origin,
    sent: args.p_id ? sent : null,
    created_at: clock.now.toISOString(),
  });
  items.forEach((item, index) => {
    const product = data.products.find((p) => p.id === item.product_id);
    if (item.product_id && !product) throw new Error('Product not found');
    const serials = ((item.serials ?? []) as string[]).map((s) => s.trim()).filter(Boolean);
    data.document_items.push({
      id: clock.id(),
      document_id: id,
      position: index + 1,
      product_id: product?.id ?? null,
      name: text(item.name) ?? product?.name ?? '',
      reference: product?.reference ?? null,
      quantity: item.quantity,
      list_price: product?.price ?? item.unit_price,
      unit_price: item.unit_price,
      discount_value: item.discount ?? 0,
      discount_unit: item.discount_unit ?? 'amount',
      discount: totals.lines[index].discount,
      total: totals.lines[index].total,
      unit_cost: product?.cost ?? 0,
      serials: serials.length ? serials : null,
    });
    if (type !== 'invoice' || !product) return;
    moveStock(data, clock, product.id, -item.quantity, 'sale', { document_id: id });
    if (!product.has_serials) return;
    if (serials.length !== item.quantity) throw new Error('Give one serial number for each piece');
    for (const serial of serials) {
      const known = data.serials.find((s) => s.product_id === product.id && s.serial === serial);
      if (known?.document_id) throw new Error('This serial number was already sold');
      // A piece never registered before is registered now, as sold.
      if (known) data.serials = data.serials.map((s) => (s === known ? { ...s, document_id: id } : s));
      else data.serials.push({ id: clock.id(), product_id: product.id, serial, document_id: id, created_at: clock.now.toISOString() });
    }
  });
  if (paid > 0) data.payments.push({ id: clock.id(), document_id: id, method: args.p_method, amount: paid, created_at: clock.now.toISOString() });
  if (charged.size > 0) charge(data, clock, id, [...charged]);
  // A note made from something already invoiced is already charged for.
  else if (type !== 'invoice' && source) markCharged(data, [id]);
  return id;
}

/** Writes down what an invoice charges for, and marks the documents that have nothing left. */
function charge(data: DemoData, clock: Clock, invoiceId: string, ids: string[]) {
  const pool = new Map([...heldBy(data, invoiceId)].map(([key, item]) => [key, item.quantity]));
  const short = new Set<string>();
  const last = new Map<string, string>();
  for (const line of leftToCharge(data, ids)) {
    const wanted = pool.get(line.goods) ?? 0;
    const quantity = Math.min(line.quantity, wanted);
    if (line.quantity < line.held) short.add(line.goods);
    pool.set(line.goods, thousandths(wanted - quantity));
    const id = clock.id();
    last.set(line.goods, id);
    data.document_charges.push({ id, invoice_id: invoiceId, document_id: line.document_id, product_id: line.product_id, name: line.name, quantity });
  }
  // More than was left: refused when part of it is on another invoice, otherwise simply an extra.
  if ([...pool].some(([key, extra]) => extra > 0 && short.has(key))) throw new Error('Some of these products were already invoiced');
  data.document_charges = data.document_charges.map((row) =>
    last.get(goods(row)) === row.id ? { ...row, quantity: thousandths(row.quantity + (pool.get(goods(row)) ?? 0)) } : row,
  );
  markCharged(data, ids.flatMap((id) => [...familyOf(data, data.documents.find((d) => d.id === id) as ShopDocument)]));
}

export function addPayment(data: DemoData, args: Args, clock: Clock = live()) {
  if (args.p_id && data.payments.some((p) => p.id === args.p_id)) return;
  if (!isMethod(args.p_method)) throw new Error('Choose a payment method');
  const amount = args.p_amount;
  if (!(amount > 0) || amount !== roundMoney(amount, data.orgs[0].currency)) throw new Error('Invalid amount');
  const doc = data.documents.find((d) => d.id === args.p_document);
  if (!doc || amount > doc.owed) throw new Error('This payment is more than what is owed');
  change(data, doc.id, { paid: cents(doc.paid + amount) });
  data.payments.push({ id: args.p_id ?? clock.id(), document_id: doc.id, method: args.p_method, amount, created_at: clock.now.toISOString() });
}

export function cancelInvoice(data: DemoData, args: Args, clock: Clock = live()): string {
  const invoice = data.documents.find((d) => d.id === args.p_document && isSale(d));
  if (!invoice) throw new Error('This invoice is already cancelled');
  const id = clock.id();
  const year = clock.now.getFullYear();
  change(data, invoice.id, { status: 'cancelled' });
  data.documents.push({
    ...invoice,
    id,
    type: 'credit_note',
    year,
    number: nextNumber(data.documents.filter((d) => d.type === 'credit_note'), year),
    source_id: invoice.id,
    deal_id: null,
    due_date: null,
    notes: text(args.p_reason),
    paid: 0,
    owed: 0,
    deliver_to: null,
    vehicle: null,
    route: null,
    status: 'issued',
    invoice_id: null,
    origin_id: null,
    sent: null,
    created_at: clock.now.toISOString(),
  });
  for (const item of data.document_items.filter((i) => i.document_id === invoice.id)) {
    data.document_items.push({ ...item, id: clock.id(), document_id: id });
    if (item.product_id) moveStock(data, clock, item.product_id, item.quantity, 'refund', { document_id: id });
  }
  data.serials = data.serials.map((s) => (s.document_id === invoice.id ? { ...s, document_id: null } : s));
  const charged = data.documents.filter((d) => data.document_charges.some((c) => c.invoice_id === invoice.id && c.document_id === d.id));
  markCharged(data, [
    ...charged.flatMap((doc) => [...familyOf(data, doc)]),
    ...data.documents.filter((d) => d.invoice_id === invoice.id).map((d) => d.id),
  ]);
  return id;
}

export function logReminder(data: DemoData, args: Args, clock: Clock = live()) {
  const docs = data.documents.filter((d) => args.p_documents.includes(d.id) && d.owed > 0);
  if (docs.length === 0) throw new Error('Document not found');
  for (const doc of docs) data.reminders.push({ id: clock.id(), document_id: doc.id, created_at: clock.now.toISOString() });
}

export function receiveDelivery(data: DemoData, args: Args, clock: Clock = live()): string {
  const sent = fingerprint(args);
  const before = args.p_id && data.deliveries.find((d) => d.id === args.p_id);
  if (before) {
    if (before.sent !== sent) throw new Error('This delivery was already saved with other contents');
    return args.p_id;
  }
  const items = ((args.p_items ?? []) as Args[]).map((item) => ({
    ...item,
    quantity: thousandths(Number(item.quantity)),
    unit_cost: cents(Number(item.unit_cost ?? Number.NaN)),
    unit_price: item.unit_price == null ? null : cents(item.unit_price),
  })) as Args[];
  const supplier = data.suppliers.find((s) => s.id === args.p_supplier);
  if (args.p_supplier && !supplier) throw new Error('Supplier not found');
  if (items.length === 0) throw new Error('The delivery is empty');
  if (items.some((item) => !(item.quantity > 0) || !(item.unit_cost >= 0) || item.unit_price < 0)) throw new Error('Invalid amount');
  const id = args.p_id ?? clock.id();
  const year = clock.now.getFullYear();
  data.deliveries.push({
    id,
    year,
    number: nextNumber(data.deliveries, year),
    supplier_id: supplier?.id ?? null,
    supplier_name: supplier?.name ?? null,
    supplier_invoice: text(args.p_supplier_invoice),
    total: cents(sum(items, (item) => roundMoney(item.quantity * item.unit_cost, data.orgs[0].currency))),
    paid: args.p_paid ?? true,
    sent: args.p_id ? sent : null,
    created_at: clock.now.toISOString(),
  });
  items.forEach((item, index) => {
    const product = data.products.find((p) => p.id === item.product_id);
    if (!product) throw new Error('Product not found');
    const price = item.unit_price ?? product.price;
    data.delivery_items.push({
      id: clock.id(),
      delivery_id: id,
      position: index + 1,
      product_id: product.id,
      name: product.name,
      reference: product.reference,
      quantity: item.quantity,
      unit_cost: item.unit_cost,
      unit_price: price,
    });
    data.products = data.products.map((p) =>
      p.id === product.id ? { ...p, cost: item.unit_cost, price, supplier_id: p.supplier_id ?? supplier?.id ?? null } : p,
    );
    moveStock(data, clock, product.id, item.quantity, 'delivery', { delivery_id: id });
    if (!product.has_serials || !item.serials) return;
    if (item.serials.length > item.quantity) throw new Error('Give one serial number for each piece');
    for (const serial of (item.serials as string[]).map((s) => s.trim()).filter(Boolean)) {
      if (data.serials.some((s) => s.product_id === product.id && s.serial === serial)) throw new Error('This serial number already exists');
      data.serials.push({ id: clock.id(), product_id: product.id, serial, document_id: null, created_at: clock.now.toISOString() });
    }
  });
  return id;
}

function importProducts(data: DemoData, args: Args, clock: Clock) {
  const before = args.p_id && data.product_imports.find((i) => i.id === args.p_id);
  if (before) return { id: before.id, added: before.added, updated: before.updated };
  const known = (args.p_rows as Args[]).map((row) => row.product_id).filter(Boolean);
  if (new Set(known).size < known.length) throw new Error('The same product is there twice');
  const batch = args.p_id ?? clock.id();
  let added = 0;
  let updated = 0;
  for (const typed of args.p_rows as Args[]) {
    const row = {
      ...typed,
      price: typed.price == null ? null : cents(typed.price),
      cost: typed.cost == null ? null : cents(typed.cost),
      quantity: thousandths(typed.quantity ?? 0),
    } as Args;
    if (row.price < 0 || row.cost < 0 || row.quantity < 0) throw new Error('Invalid amount');
    if (row.product_id) {
      const product = data.products.find((p) => p.id === row.product_id);
      if (!product) throw new Error('Product not found');
      if (args.p_update_prices === false) continue;
      const next = { price: row.price ?? product.price, cost: row.cost ?? product.cost };
      data.products = data.products.map((p) => (p.id === product.id ? { ...p, ...next } : p));
      data.product_import_rows.push({
        id: clock.id(),
        import_id: batch,
        product_id: product.id,
        is_new: false,
        old_price: product.price,
        old_cost: product.cost,
        new_price: next.price,
        new_cost: next.cost,
      });
      updated++;
      continue;
    }
    if (!text(row.name) || row.price == null) throw new Error('A line has no name or no price');
    const product = checkProduct(data, {
      ...NEW_PRODUCT,
      id: clock.id(),
      name: text(row.name) as string,
      reference: row.reference ?? '',
      barcode: text(row.barcode),
      category: text(row.category),
      price: row.price,
      cost: row.cost ?? 0,
      created_at: clock.now.toISOString(),
      updated_at: clock.now.toISOString(),
    });
    data.products = [...data.products, product];
    if (row.quantity > 0) moveStock(data, clock, product.id, row.quantity, 'import');
    data.product_import_rows.push({
      id: clock.id(),
      import_id: batch,
      product_id: product.id,
      is_new: true,
      old_price: null,
      old_cost: null,
      new_price: product.price,
      new_cost: product.cost,
    });
    added++;
  }
  if (added + updated === 0) throw new Error('There is nothing to import');
  data.product_imports.push({ id: batch, added, updated, undone_at: null, created_at: clock.now.toISOString() });
  return { id: batch, added, updated };
}

/** The columns a product has when nothing was typed. */
export const NEW_PRODUCT: Omit<Product, 'id' | 'name' | 'created_at' | 'updated_at'> = {
  reference: '',
  category: null,
  barcode: null,
  price: 0,
  cost: 0,
  stock: 0,
  low_stock: 5,
  brand: null,
  unit: null,
  description: null,
  photo: null,
  supplier_id: null,
  has_serials: false,
};

function undoImport(data: DemoData, args: Args, clock: Clock) {
  const batch = data.product_imports.find((i) => i.id === args.p_import && !i.undone_at);
  if (!batch) throw new Error('This import was already undone');
  // An older one could bring back a price that a later import relied on.
  if (data.product_imports.filter((i) => !i.undone_at).pop() !== batch) throw new Error('Only the latest import can be undone');
  const rows = data.product_import_rows.filter((r) => r.import_id === batch.id);
  const added = new Set(rows.filter((r) => r.is_new).map((r) => r.product_id));
  if (
    data.document_items.some((i) => i.product_id && added.has(i.product_id)) ||
    data.stock_movements.some((m) => added.has(m.product_id) && m.reason !== 'import')
  ) {
    throw new Error('Some of these products were already used');
  }
  const old = new Map(rows.filter((r) => !r.is_new).map((r) => [r.product_id, r]));
  data.products = data.products
    .filter((p) => !added.has(p.id))
    .map((p) => {
      const row = old.get(p.id);
      if (!row) return p;
      return {
        ...p,
        price: p.price === row.new_price ? (row.old_price as number) : p.price,
        cost: p.cost === row.new_cost ? (row.old_cost as number) : p.cost,
      };
    });
  data.stock_movements = data.stock_movements.filter((m) => !added.has(m.product_id));
  data.product_import_rows = data.product_import_rows.filter((r) => !added.has(r.product_id));
  data.product_imports = data.product_imports.map((i) => (i === batch ? { ...i, undone_at: clock.now.toISOString() } : i));
}

// ── Closing the day ─────────────────────────────────────────────────────────────

const dayOf = (iso: string) => localDay(new Date(iso));

function cashTaken(data: DemoData, day: string): number {
  const cash = data.payments.filter((p) => p.method === 'cash');
  const refunded = new Set(data.documents.filter((d) => d.type === 'credit_note' && dayOf(d.created_at) === day).map((d) => d.source_id));
  return cents(
    sum(cash.filter((p) => dayOf(p.created_at) === day), (p) => p.amount) - sum(cash.filter((p) => refunded.has(p.document_id)), (p) => p.amount),
  );
}

export function closeDay(data: DemoData, args: Args, clock: Clock = live()) {
  if (!args.p_day || args.p_day > localDay(clock.now)) throw new Error('This day is not over yet');
  const opening = args.p_opening ?? 0;
  const taken_out = args.p_taken_out ?? 0;
  const valid = (amount: number) => amount >= 0 && amount === roundMoney(amount, data.orgs[0].currency);
  if (args.p_counted == null || ![opening, taken_out, args.p_counted].every(valid)) throw new Error('Invalid amount');
  const cash_sales = cashTaken(data, args.p_day);
  const expected = cents(opening + cash_sales - taken_out);
  const closing = {
    id: data.day_closings.find((c) => c.day === args.p_day)?.id ?? clock.id(),
    day: args.p_day as string,
    opening,
    cash_sales,
    taken_out,
    expected,
    counted: args.p_counted as number,
    difference: cents(args.p_counted - expected),
    created_at: clock.now.toISOString(),
  };
  data.day_closings = [...data.day_closings.filter((c) => c.day !== closing.day), closing];
  return closing;
}

function cashDay(data: DemoData, day: string): CashDay {
  const before = data.day_closings.filter((c) => c.day < day).sort((a, b) => b.day.localeCompare(a.day));
  return {
    cash_sales: cashTaken(data, day),
    last_counted: before[0]?.counted ?? null,
    closing: data.day_closings.find((c) => c.day === day) ?? null,
  };
}

// ── Totals ──────────────────────────────────────────────────────────────────────

const byText = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1);

/** Sales between two days, with each product's share of them once the document's own discount is spread out. */
function soldBetween(data: DemoData, from: string, to: string) {
  const sales = data.documents.filter((doc) => isSale(doc) && dayOf(doc.created_at) >= from && dayOf(doc.created_at) <= to);
  const byId = new Map(sales.map((doc) => [doc.id, doc]));
  const cost = new Map<string, number>();
  const now = new Map(data.products.map((product) => [product.id, product]));
  const products = new Map<string, ShopReport['products'][number]>();
  for (const item of data.document_items) {
    const doc = byId.get(item.document_id);
    if (!doc) continue;
    const net = doc.total + doc.discount;
    const total = net > 0 ? (item.total * doc.total) / net : 0;
    const spent = Number((item.quantity * item.unit_cost).toFixed(5));
    cost.set(doc.id, (cost.get(doc.id) ?? 0) + spent);
    // Each product once, under its present name; what is not in the product list counts by its name.
    const product = now.get(item.product_id ?? '');
    const key = item.product_id ?? `name:${item.name}`;
    const entry = products.get(key) ?? {
      product_id: item.product_id,
      name: product?.name ?? item.name,
      reference: product?.reference ?? null,
      quantity: 0,
      total: 0,
      profit: 0,
    };
    if (!product && item.reference && (!entry.reference || item.reference > entry.reference)) entry.reference = item.reference;
    entry.quantity = thousandths(entry.quantity + item.quantity);
    entry.total += total;
    entry.profit += total - spent;
    products.set(key, entry);
  }
  return {
    sales,
    cost,
    products: [...products.values()]
      .map((p) => ({ ...p, total: cents(p.total), profit: cents(p.profit) }))
      .sort((a, b) => b.total - a.total || byText(a.name, b.name) || byText(a.reference ?? '\uffff', b.reference ?? '\uffff')),
  };
}

function summary(data: DemoData, count: number, now: Date): ShopSummary {
  const days = Array.from({ length: Math.min(count, 366) }, (_, i, all = Math.min(count, 366)) => ({
    day: addDays(now, i - (all - 1)),
    total: 0,
    sales: 0,
    profit: 0,
  }));
  const byDay = new Map(days.map((day) => [day.day, day]));
  const { sales, cost, products } = soldBetween(data, days[0].day, days[days.length - 1].day);
  for (const doc of sales) {
    const day = byDay.get(dayOf(doc.created_at));
    if (!day) continue;
    day.total = cents(day.total + doc.total);
    day.sales += 1;
    day.profit += doc.total - (cost.get(doc.id) ?? 0);
  }
  for (const day of days) day.profit = cents(day.profit);
  const unpaid = data.documents.filter((doc) => doc.owed > 0);
  return {
    days,
    owed: cents(sum(unpaid, (doc) => doc.owed)),
    unpaid: unpaid.length,
    low_stock: data.products.filter((p) => p.stock <= p.low_stock).length,
    top: products.slice(0, 5).map(({ product_id, name, quantity, total }) => ({ product_id, name, quantity, total })),
  };
}

function report(data: DemoData, from: string, to: string): ShopReport {
  const { sales, cost, products } = soldBetween(data, from, to);
  const ids = new Set(sales.map((doc) => doc.id));
  const methods = new Map<PaymentMethod | 'credit', number>();
  for (const payment of data.payments) {
    if (ids.has(payment.document_id)) methods.set(payment.method, cents((methods.get(payment.method) ?? 0) + payment.amount));
  }
  const owed = cents(sum(sales, (doc) => doc.owed));
  if (owed > 0) methods.set('credit', owed);
  const sold = cents(sum(sales, (doc) => doc.total));
  return {
    sold,
    sales: sales.length,
    profit: cents(sold - sum([...cost.values()], (value) => value)),
    products,
    methods: [...methods].map(([method, total]) => ({ method, total })).sort((a, b) => b.total - a.total || (a.method < b.method ? -1 : 1)),
  };
}

function debts(data: DemoData, today: string): Debts {
  const unpaid = data.documents.filter((doc) => doc.owed > 0);
  const late = unpaid.filter((doc) => doc.due_date && doc.due_date < today);
  const customers = new Map<string, Debts['customers'][number]>();
  for (const doc of unpaid) {
    const key = doc.contact_id ?? doc.company_id ?? doc.customer_name ?? '';
    const entry = customers.get(key) ?? {
      contact_id: doc.contact_id,
      company_id: doc.contact_id ? null : doc.company_id,
      name: doc.customer_name,
      owed: 0,
      late: 0,
      invoices: 0,
      due_date: null,
    };
    entry.owed = cents(entry.owed + doc.owed);
    if (late.includes(doc)) entry.late = cents(entry.late + doc.owed);
    entry.invoices += 1;
    if (doc.due_date && (!entry.due_date || doc.due_date < entry.due_date)) entry.due_date = doc.due_date;
    if ((doc.customer_name ?? '') > (entry.name ?? '')) entry.name = doc.customer_name;
    customers.set(key, entry);
  }
  return {
    owed: cents(sum(unpaid, (doc) => doc.owed)),
    late: cents(sum(late, (doc) => doc.owed)),
    invoices: unpaid.length,
    late_invoices: late.length,
    customers: [...customers.values()].sort(
      (a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || b.owed - a.owed || ((a.name ?? '') < (b.name ?? '') ? -1 : 1),
    ),
  };
}

// ── The one door ────────────────────────────────────────────────────────────────

/** Like a database transaction: an error leaves the data as it was. */
export function runShopFunction(data: DemoData, name: string, args: Args, clock: Clock = live()): unknown {
  const draft = Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, [...rows]])) as unknown as DemoData;
  const result = run(draft, name, args, clock);
  Object.assign(data, draft);
  return result ?? null;
}

function run(data: DemoData, name: string, args: Args, clock: Clock): unknown {
  switch (name) {
    case 'create_document':
      return createDocument(data, args, clock);
    case 'cancel_invoice':
      return cancelInvoice(data, args, clock);
    case 'add_payment':
      return addPayment(data, args, clock);
    case 'left_on':
      return leftOn(data, args.p_documents, args.p_type);
    case 'change_payment_method':
      if (!isMethod(args.p_method)) throw new Error('Choose a payment method');
      if (!data.payments.some((p) => p.id === args.p_payment)) throw new Error('Payment not found');
      data.payments = data.payments.map((p) => (p.id === args.p_payment ? { ...p, method: args.p_method } : p));
      return null;
    case 'log_reminder':
      return logReminder(data, args, clock);
    case 'adjust_stock': {
      if (args.p_id && data.stock_movements.some((m) => m.id === args.p_id)) return null;
      const { p_reason } = args;
      const p_change = thousandths(args.p_change ?? 0);
      const valid = p_reason === 'correction' || (p_reason === 'restock' && p_change > 0) || (p_reason === 'removal' && p_change < 0);
      if (!p_change || !valid) throw new Error('Invalid stock change');
      const serials = (args.p_serials ?? []) as string[];
      const p_note = [args.p_note?.trim(), serials.join(', ')].filter(Boolean).join(' · ');
      const left = moveStock(data, clock, args.p_product, p_change, p_reason, { note: p_note }, args.p_id);
      if (p_reason === 'removal' && left < 0) throw new Error('There is not that much in stock');
      if (serials.length > 0) {
        const gone = data.serials.filter((s) => s.product_id === args.p_product && !s.document_id && serials.includes(s.serial));
        if (gone.length !== serials.length || gone.length !== -p_change) throw new Error('Give one serial number for each piece');
        data.serials = data.serials.filter((s) => !gone.includes(s));
      }
      return null;
    }
    case 'count_stock': {
      const product = data.products.find((p) => p.id === args.p_product);
      if (args.p_counted == null || args.p_counted < 0) throw new Error('Invalid stock change');
      if (!product) throw new Error('Product not found');
      moveStock(data, clock, product.id, thousandths(thousandths(args.p_counted) - product.stock), 'count', { note: args.p_note });
      return null;
    }
    case 'receive_delivery':
      return receiveDelivery(data, args, clock);
    case 'pay_delivery':
      if (!data.deliveries.some((d) => d.id === args.p_delivery && !d.paid)) throw new Error('This delivery is already paid');
      data.deliveries = data.deliveries.map((d) => (d.id === args.p_delivery ? { ...d, paid: true } : d));
      return null;
    case 'import_products':
      return importProducts(data, args, clock);
    case 'undo_import':
      return undoImport(data, args, clock);
    case 'close_day':
      return closeDay(data, args, clock);
    case 'cash_day':
      return cashDay(data, args.p_day);
    case 'shop_summary':
      return summary(data, args.p_days, clock.now);
    case 'shop_report':
      return report(data, args.p_from, args.p_to);
    case 'debts':
      return debts(data, args.p_today);
    default:
      throw new Error(`The demo has no function called ${name}`);
  }
}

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
const text = (value: unknown) => String(value ?? '').trim() || null;
const isSale = (doc: ShopDocument) => doc.type === 'invoice' && doc.status === 'issued';
const canBeCharged = (type: DocumentType) => type !== 'invoice' && type !== 'credit_note';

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
) {
  const product = data.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found');
  const stock = Number((product.stock + change).toFixed(3));
  data.products = data.products.map((p) => (p.id === productId ? { ...p, stock } : p));
  data.stock_movements.push({
    id: clock.id(),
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
    return { ...next, owed: isSale(next) ? next.total - next.paid : 0 };
  });
}

function pay(data: DemoData, clock: Clock, documentId: string, method: PaymentMethod | null | undefined, amount: number) {
  if (!method) throw new Error('Choose a payment method');
  data.payments.push({ id: clock.id(), document_id: documentId, method, amount, created_at: clock.now.toISOString() });
}

export function createDocument(data: DemoData, args: Args, clock: Clock = live()): string {
  if (args.p_id && data.documents.some((d) => d.id === args.p_id)) return args.p_id;

  const type = args.p_type as DocumentType;
  const items = (args.p_items ?? []) as Args[];
  const paid = args.p_paid ?? 0;
  const { currency, tax_rate } = data.orgs[0];
  if (!['quote', 'proforma', 'order', 'invoice', 'delivery_note', 'transport_note'].includes(type)) throw new Error('Unknown document type');

  const contact = data.contacts.find((c) => c.id === args.p_contact);
  const company = data.companies.find((c) => c.id === args.p_company);
  if ((args.p_contact && !contact) || (args.p_company && !company)) throw new Error('Customer not found');
  const customer = [company?.name, contact && `${contact.first_name} ${contact.last_name}`.trim()].filter(Boolean).join(', ') || null;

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
  if (items.some((item) => !(item.quantity > 0) || !(item.unit_price >= 0))) throw new Error('Invalid amount');
  const totals = documentTotals(items as never, args.p_discount ?? 0, args.p_discount_unit ?? 'amount', currency);
  if (totals.error) throw new Error(totals.error);
  const { total } = totals;
  if (type !== 'invoice' && paid !== 0) throw new Error('Only invoices can be paid');
  if (paid < 0 || paid > total) throw new Error('Invalid amount paid');
  if (paid > 0 && !args.p_method) throw new Error('Choose a payment method');
  if (!customer && (type !== 'invoice' || paid < total)) throw new Error('Choose a customer');

  let due: string | null = args.p_due_date ?? null;
  if (type === 'invoice' && paid < total) {
    due ??= addDays(clock.now, contact?.payment_days ?? company?.payment_days ?? 0);
    const over = (limit: number | null | undefined, mine: (doc: ShopDocument) => boolean) =>
      limit != null && total - paid + sum(data.documents.filter(mine), (d) => d.owed) > limit;
    if (
      (contact && over(contact.credit_limit, (d) => d.contact_id === contact.id)) ||
      (company && over(company.credit_limit, (d) => d.company_id === company.id))
    ) {
      throw new Error('This goes over the credit limit');
    }
  }

  const id = args.p_id ?? clock.id();
  const year = clock.now.getFullYear();
  // A delivery note made from an invoice is already charged for.
  const alreadyCharged = source?.type === 'invoice' && (type === 'delivery_note' || type === 'transport_note');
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
    discount_value: args.p_discount ?? 0,
    discount_unit: args.p_discount_unit ?? 'amount',
    tax_rate,
    total,
    paid,
    owed: type === 'invoice' ? total - paid : 0,
    deliver_to: text(args.p_deliver_to),
    vehicle: text(args.p_vehicle),
    route: text(args.p_route),
    status: alreadyCharged ? 'invoiced' : 'issued',
    invoice_id: alreadyCharged ? source.id : null,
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
  if (paid > 0) pay(data, clock, id, args.p_method, paid);
  if (charged.size > 0) {
    for (const linked of linkedDocuments(data, charged)) {
      if (linked.status === 'issued') change(data, linked.id, { status: 'invoiced', invoice_id: id });
    }
  }
  return id;
}

/** These documents, what they came from (the order) and what was made from them (its delivery notes). */
function linkedDocuments(data: DemoData, ids: Set<string>): ShopDocument[] {
  const up = new Set(ids);
  const down = new Set(ids);
  for (let grown = true; grown; ) {
    grown = false;
    for (const doc of data.documents) {
      if (!canBeCharged(doc.type)) continue;
      if (up.has(doc.id) && doc.source_id && !up.has(doc.source_id)) {
        up.add(doc.source_id);
        grown = true;
      }
      if (doc.source_id && down.has(doc.source_id) && !down.has(doc.id)) {
        down.add(doc.id);
        grown = true;
      }
    }
  }
  return data.documents.filter((doc) => canBeCharged(doc.type) && (up.has(doc.id) || down.has(doc.id)));
}

export function addPayment(data: DemoData, args: Args, clock: Clock = live()) {
  const doc = data.documents.find((d) => d.id === args.p_document);
  if (!doc || !(args.p_amount > 0) || args.p_amount > doc.owed) throw new Error('This payment is more than what is owed');
  change(data, doc.id, { paid: doc.paid + args.p_amount });
  pay(data, clock, doc.id, args.p_method, args.p_amount);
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
    created_at: clock.now.toISOString(),
  });
  for (const item of data.document_items.filter((i) => i.document_id === invoice.id)) {
    data.document_items.push({ ...item, id: clock.id(), document_id: id });
    if (item.product_id) moveStock(data, clock, item.product_id, item.quantity, 'refund', { document_id: id });
  }
  data.serials = data.serials.map((s) => (s.document_id === invoice.id ? { ...s, document_id: null } : s));
  for (const doc of data.documents.filter((d) => d.invoice_id === invoice.id)) change(data, doc.id, { status: 'issued', invoice_id: null });
  return id;
}

export function logReminder(data: DemoData, args: Args, clock: Clock = live()) {
  const docs = data.documents.filter((d) => args.p_documents.includes(d.id) && d.owed > 0);
  if (docs.length === 0) throw new Error('Document not found');
  for (const doc of docs) data.reminders.push({ id: clock.id(), document_id: doc.id, created_at: clock.now.toISOString() });
}

export function receiveDelivery(data: DemoData, args: Args, clock: Clock = live()): string {
  if (args.p_id && data.deliveries.some((d) => d.id === args.p_id)) return args.p_id;
  const items = (args.p_items ?? []) as Args[];
  const supplier = data.suppliers.find((s) => s.id === args.p_supplier);
  if (args.p_supplier && !supplier) throw new Error('Supplier not found');
  if (items.length === 0) throw new Error('The delivery is empty');
  const id = args.p_id ?? clock.id();
  const year = clock.now.getFullYear();
  data.deliveries.push({
    id,
    year,
    number: nextNumber(data.deliveries, year),
    supplier_id: supplier?.id ?? null,
    supplier_name: supplier?.name ?? null,
    supplier_invoice: text(args.p_supplier_invoice),
    total: sum(items, (item) => roundMoney(item.quantity * item.unit_cost, data.orgs[0].currency)),
    paid: args.p_paid ?? true,
    created_at: clock.now.toISOString(),
  });
  items.forEach((item, index) => {
    const product = data.products.find((p) => p.id === item.product_id);
    if (!product) throw new Error('Product not found');
    if (!(item.quantity > 0) || !(item.unit_cost >= 0) || item.unit_price < 0) throw new Error('Invalid amount');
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
  const batch = clock.id();
  let added = 0;
  let updated = 0;
  for (const row of args.p_rows as Args[]) {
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
    if (!text(row.name) || row.price == null || row.quantity < 0) throw new Error('A line has no name or no price');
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
  return sum(cash.filter((p) => dayOf(p.created_at) === day), (p) => p.amount) - sum(cash.filter((p) => refunded.has(p.document_id)), (p) => p.amount);
}

export function closeDay(data: DemoData, args: Args, clock: Clock = live()) {
  if (!args.p_day || args.p_day > localDay(clock.now)) throw new Error('This day is not over yet');
  const opening = args.p_opening ?? 0;
  const taken_out = args.p_taken_out ?? 0;
  if (args.p_counted == null || args.p_counted < 0 || opening < 0 || taken_out < 0) throw new Error('Invalid amount');
  const cash_sales = cashTaken(data, args.p_day);
  const expected = opening + cash_sales - taken_out;
  const closing = {
    id: data.day_closings.find((c) => c.day === args.p_day)?.id ?? clock.id(),
    day: args.p_day as string,
    opening,
    cash_sales,
    taken_out,
    expected,
    counted: args.p_counted as number,
    difference: args.p_counted - expected,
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

/** Sales between two days, with each product's share of them once the document's own discount is spread out. */
function soldBetween(data: DemoData, from: string, to: string) {
  const sales = data.documents.filter((doc) => isSale(doc) && dayOf(doc.created_at) >= from && dayOf(doc.created_at) <= to);
  const byId = new Map(sales.map((doc) => [doc.id, doc]));
  const cost = new Map<string, number>();
  const products = new Map<string, { name: string; reference: string | null; quantity: number; total: number; profit: number }>();
  for (const item of data.document_items) {
    const doc = byId.get(item.document_id);
    if (!doc) continue;
    const net = doc.total + doc.discount;
    const total = net > 0 ? (item.total * doc.total) / net : 0;
    const spent = item.quantity * item.unit_cost;
    cost.set(doc.id, (cost.get(doc.id) ?? 0) + spent);
    const entry = products.get(item.name) ?? { name: item.name, reference: null, quantity: 0, total: 0, profit: 0 };
    if (item.reference && (!entry.reference || item.reference > entry.reference)) entry.reference = item.reference;
    entry.quantity = Number((entry.quantity + item.quantity).toFixed(3));
    entry.total += total;
    entry.profit += total - spent;
    products.set(item.name, entry);
  }
  return {
    sales,
    cost,
    products: [...products.values()]
      .map((p) => ({ ...p, total: cents(p.total), profit: cents(p.profit) }))
      .sort((a, b) => b.total - a.total || (a.name < b.name ? -1 : 1)),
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
    day.total += doc.total;
    day.sales += 1;
    day.profit = cents(day.profit + doc.total - (cost.get(doc.id) ?? 0));
  }
  const unpaid = data.documents.filter((doc) => doc.owed > 0);
  return {
    days,
    owed: sum(unpaid, (doc) => doc.owed),
    unpaid: unpaid.length,
    low_stock: data.products.filter((p) => p.stock <= p.low_stock).length,
    top: products.slice(0, 5).map(({ name, quantity, total }) => ({ name, quantity, total })),
  };
}

function report(data: DemoData, from: string, to: string): ShopReport {
  const { sales, cost, products } = soldBetween(data, from, to);
  const ids = new Set(sales.map((doc) => doc.id));
  const methods = new Map<PaymentMethod | 'credit', number>();
  for (const payment of data.payments) {
    if (ids.has(payment.document_id)) methods.set(payment.method, (methods.get(payment.method) ?? 0) + payment.amount);
  }
  const owed = sum(sales, (doc) => doc.owed);
  if (owed > 0) methods.set('credit', owed);
  const sold = sum(sales, (doc) => doc.total);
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
    entry.owed += doc.owed;
    entry.late += late.includes(doc) ? doc.owed : 0;
    entry.invoices += 1;
    if (doc.due_date && (!entry.due_date || doc.due_date < entry.due_date)) entry.due_date = doc.due_date;
    if ((doc.customer_name ?? '') > (entry.name ?? '')) entry.name = doc.customer_name;
    customers.set(key, entry);
  }
  return {
    owed: sum(unpaid, (doc) => doc.owed),
    late: sum(late, (doc) => doc.owed),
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
    case 'change_payment_method':
      data.payments = data.payments.map((p) => (p.id === args.p_payment ? { ...p, method: args.p_method } : p));
      return null;
    case 'log_reminder':
      return logReminder(data, args, clock);
    case 'adjust_stock': {
      const { p_change, p_reason } = args;
      const valid = p_reason === 'correction' || (p_reason === 'restock' && p_change > 0) || (p_reason === 'removal' && p_change < 0);
      if (!p_change || !valid) throw new Error('Invalid stock change');
      const serials = (args.p_serials ?? []) as string[];
      const p_note = [args.p_note?.trim(), serials.join(', ')].filter(Boolean).join(' · ');
      const left = moveStock(data, clock, args.p_product, p_change, p_reason, { note: p_note });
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
      moveStock(data, clock, product.id, Number((args.p_counted - product.stock).toFixed(3)), 'count', { note: args.p_note });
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

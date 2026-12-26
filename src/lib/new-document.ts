import type { NewDocument, NewDocumentItem } from '../hooks/use-shop';
import { roundMoney } from './pricing';
import type { Company, Contact, DiscountUnit, DocumentItem, DocumentWithDetails, LeftOn, Product, ShopDocument } from '../types/schema';

/** The eight choices on screen. Three of them are invoices. */
export const KINDS = ['invoice', 'paid', 'quote', 'proforma', 'order', 'delivery_note', 'transport_note', 'grouped'] as const;
export type Kind = (typeof KINDS)[number];

export const kindFrom = (param: string | null): Kind => KINDS.find((kind) => kind === param) ?? 'invoice';
export const documentType = (kind: Kind): NewDocument['p_type'] => (kind === 'paid' || kind === 'grouped' ? 'invoice' : kind);
/** The customer pays later. */
export const isCredit = (kind: Kind) => kind === 'invoice' || kind === 'grouped';
/** Invoices take the products out of the stock, so they need the serial numbers. */
export const movesStock = (kind: Kind) => documentType(kind) === 'invoice';
export const hasValidity = (kind: Kind) => kind === 'quote' || kind === 'proforma';
/** These charge or bring goods: made from an order, they start with what remains of it. */
export function leftType(kind: Kind) {
  const type = documentType(kind);
  return type === 'invoice' || type === 'delivery_note' || type === 'transport_note' ? type : null;
}
export const hasPlace = (kind: Kind) => kind === 'order' || kind === 'delivery_note' || kind === 'transport_note';

export interface Discount {
  /** As typed: '5'. */
  value: string;
  unit: DiscountUnit;
}

export interface Line {
  key: string;
  /** null for a service or anything else that is not in the product list. */
  productId: string | null;
  name: string;
  quantity: string;
  price: string;
  discount: Discount;
  serials: string[];
  /** Came with the document in ?source=, which a grouped invoice charges for by ticking it instead. */
  fromSource?: boolean;
  /** Part of a line of another document: how much of that line went before, to share its discount in money. */
  part?: { quantity: number; before: number; discount: number };
}

const NO_DISCOUNT: Discount = { value: '', unit: 'percent' };
export const toNumber = (typed: string) => Number(typed) || 0;
const typed = (value: number | string) => (Number(value) ? String(Number(value)) : '');

export const freeLine = (name = '', price = ''): Line => ({
  key: crypto.randomUUID(),
  productId: null,
  name,
  quantity: '1',
  price,
  discount: NO_DISCOUNT,
  serials: [],
});

/** One more of a product: a new line, or a higher quantity on the line it already has. */
export function addProduct(lines: Line[], product: Product): Line[] {
  const known = lines.find((line) => line.productId === product.id);
  if (!known) return [...lines, { ...freeLine(product.name, String(Number(product.price))), productId: product.id }];
  return lines.map((line) => (line === known ? { ...line, quantity: String(toNumber(line.quantity) + 1) } : line));
}

const lineFrom = (item: DocumentItem): Omit<Line, 'key'> => ({
  productId: item.product_id,
  name: item.name,
  quantity: String(Number(item.quantity)),
  price: String(Number(item.unit_price)),
  discount: { value: typed(item.discount_value), unit: Number(item.discount_value) ? item.discount_unit : 'percent' },
  serials: [],
});

export const linesFrom = (doc: DocumentWithDetails): Line[] => doc.document_items.map((item) => ({ ...lineFrom(item), key: item.id }));

// ── What is left of an earlier document ─────────────────────────────────────
// An order can be delivered and invoiced in several times. A discount in money is shared between them in
// proportion, and the last one takes what remains, so together they come to exactly what was agreed.

/** `amount` for the pieces after `before`, out of `whole`. */
function shareOf(amount: number, before: number, now: number, whole: number, currency: string) {
  if (whole <= 0) return 0;
  const upTo = (count: number) => roundMoney((amount * Math.min(count, whole)) / whole, currency);
  return roundMoney(upTo(before + now) - upTo(before), currency);
}

const goodsOf = (item: Pick<LeftOn, 'product_id' | 'name'>) => item.product_id ?? item.name.trim();
const exact = (count: number) => Number(count.toFixed(3));

/** For each line of a document, how much of it went before and how much is left. Without `left`, all of it is. */
function partsOf(doc: DocumentWithDetails, left: LeftOn[] = []) {
  const gone = new Map<string, number>();
  for (const entry of left.filter((one) => one.document_id === doc.id)) {
    const held = doc.document_items.filter((item) => goodsOf(item) === goodsOf(entry)).reduce((sum, item) => sum + Number(item.quantity), 0);
    gone.set(goodsOf(entry), Math.max(0, held - Number(entry.quantity)));
  }
  return doc.document_items.map((item) => {
    const count = Number(item.quantity);
    const before = exact(Math.min(count, gone.get(goodsOf(item)) ?? 0));
    gone.set(goodsOf(item), (gone.get(goodsOf(item)) ?? 0) - before);
    return { item, before, left: exact(count - before) };
  });
}

/** Whether a document still has goods to deliver or to invoice. */
export function whatRemains(doc: DocumentWithDetails, left: LeftOn[]): 'all' | 'part' | 'none' {
  const parts = partsOf(doc, left);
  if (parts.every((part) => part.before === 0)) return 'all';
  return parts.some((part) => part.left > 0) ? 'part' : 'none';
}

/** The lines still to deliver or to invoice. */
export const remainingLines = (doc: DocumentWithDetails, left: LeftOn[], currency: string): Line[] =>
  partsOf(doc, left)
    .filter((part) => part.left > 0)
    .map(({ item, before, left: count }) => {
      const line: Line = { ...lineFrom(item), key: item.id, quantity: String(count) };
      if (line.discount.unit !== 'amount') return line;
      line.part = { quantity: Number(item.quantity), before, discount: Number(item.discount_value) };
      return { ...line, discount: partDiscount(line.part, count, currency) };
    });

const partDiscount = ({ quantity, before, discount }: NonNullable<Line['part']>, count: number, currency: string): Discount => ({
  value: typed(shareOf(discount, before, count, quantity, currency)),
  unit: 'amount',
});

/** A line after someone typed in it. The shared discount follows the quantity until it is changed by hand. */
export function changeLine(line: Line, values: Partial<Line>, currency: string): Line {
  const next = { ...line, ...values };
  if (values.discount) return { ...next, part: undefined };
  if (values.quantity === undefined || !line.part) return next;
  return { ...next, discount: partDiscount(line.part, toNumber(values.quantity), currency) };
}

/** What `count` pieces of a line come to after its own discount. */
function worth(item: DocumentItem, count: number, currency: string) {
  const gross = roundMoney(count * Number(item.unit_price), currency);
  const value = Number(item.discount_value);
  return gross - (item.discount_unit === 'percent' ? roundMoney((gross * value) / 100, currency) : roundMoney((value * count) / Number(item.quantity), currency));
}

/** The part of a document's own discount in money that goes with these quantities, by line. */
function sharedDiscount(doc: DocumentWithDetails, amount: number, left: LeftOn[], countOf: (item: DocumentItem) => number, currency: string) {
  let [before, now, whole] = [0, 0, 0];
  for (const { item, before: gone, left: remaining } of partsOf(doc, left)) {
    const start = worth(item, gone, currency);
    before += start;
    now += worth(item, exact(gone + Math.min(remaining, countOf(item))), currency) - start;
    whole += worth(item, Number(item.quantity), currency);
  }
  return shareOf(amount, before, now, whole, currency);
}

/**
 * The lines of several delivery notes, with the same product at the same price on one line. A percentage or
 * part of a piece is rounded on each note, so those lines stay apart: together they could come to one franc more.
 */
export function mergeNotes(notes: DocumentWithDetails[], left: LeftOn[] = [], currency = 'XOF'): Line[] {
  const merged = new Map<string, Line>();
  for (const { part, ...line } of notes.flatMap((note) => remainingLines(note, left, currency))) {
    const gross = toNumber(line.quantity) * toNumber(line.price);
    const rounded = (line.discount.unit === 'percent' && line.discount.value !== '') || roundMoney(gross, currency) !== Number(gross.toFixed(6));
    // The key stays the same when another note is ticked, so what was typed on a line stays too.
    const key = rounded ? line.key : ['note', line.productId ?? line.name, line.price].join('|');
    const before = merged.get(key);
    if (!before) {
      merged.set(key, { ...line, key });
      continue;
    }
    const discount = toNumber(before.discount.value) + toNumber(line.discount.value);
    merged.set(key, {
      ...before,
      quantity: String(exact(toNumber(before.quantity) + toNumber(line.quantity))),
      discount: { unit: discount ? 'amount' : 'percent', value: typed(roundMoney(discount, currency)) },
    });
  }
  return [...merged.values()];
}

/** SQL refuses to charge for documents of different customers together. */
export const sameCustomer = (a: Pick<ShopDocument, 'contact_id' | 'company_id'>, b: Pick<ShopDocument, 'contact_id' | 'company_id'>) =>
  a.contact_id === b.contact_id && a.company_id === b.company_id;

export const isNote = (doc: Pick<ShopDocument, 'type' | 'status'>) =>
  (doc.type === 'delivery_note' || doc.type === 'transport_note') && doc.status === 'issued';

interface DiscountContext {
  source?: DocumentWithDetails | null;
  /** Only for a grouped invoice. */
  notes: DocumentWithDetails[];
  usual: number;
  /** What is left of `source` or `notes`, and the lines of `source` still on the form. */
  left?: LeftOn[] | null;
  lines?: Line[];
  currency?: string;
}

/** The discount on the total before anyone types one: what was agreed on the earlier documents, or the customer's usual one. */
export function startingDiscount({ source, notes, usual, left, lines = [], currency = 'XOF' }: DiscountContext): Discount {
  if (notes.length > 0) {
    const all = (item: DocumentItem) => Number(item.quantity);
    const sum = notes.reduce((total, note) => total + sharedDiscount(note, Number(note.discount), left ?? [], all, currency), 0);
    return { value: typed(roundMoney(sum, currency)), unit: 'amount' };
  }
  if (source && left && source.discount_unit === 'amount' && Number(source.discount_value)) {
    const countOf = (item: DocumentItem) => toNumber(lines.find((line) => line.key === item.id)?.quantity ?? '');
    return { value: typed(sharedDiscount(source, Number(source.discount_value), left, countOf, currency)), unit: 'amount' };
  }
  if (source) return { value: typed(source.discount_value), unit: Number(source.discount_value) ? source.discount_unit : 'percent' };
  return { value: typed(usual), unit: 'percent' };
}

export const MAX_SERIALS = 100;

export interface LineProblems {
  name?: string;
  quantity?: string;
  price?: string;
  serials?: string;
}

/** What is missing on a line, as English texts for t(). */
export function lineProblems(line: Line, needsSerials: boolean): LineProblems {
  const problems: LineProblems = {};
  const count = toNumber(line.quantity);
  if (!line.name.trim()) problems.name = 'Write a name';
  if (count <= 0) problems.quantity = 'Write a quantity';
  if (line.price === '' || !Number.isFinite(Number(line.price))) problems.price = 'Write a price';
  if (needsSerials && !problems.quantity) {
    const serials = serialsOf(line);
    if (!Number.isInteger(count)) problems.quantity = 'Write a whole number';
    else if (count > MAX_SERIALS) problems.quantity = 'At most 100 pieces at a time for this product';
    else if (serials.length < count) problems.serials = 'Give one serial number for each piece';
    else if (new Set(serials).size < serials.length) problems.serials = 'The same serial number is written twice';
  }
  return problems;
}

/** The serial numbers of the pieces on this line; those left over from a higher quantity are not counted. */
const serialsOf = (line: Line) =>
  line.serials
    .slice(0, toNumber(line.quantity))
    .map((serial) => serial.trim())
    .filter(Boolean);

export const toItem = (line: Line, needsSerials: boolean): NewDocumentItem => ({
  product_id: line.productId,
  name: line.name.trim(),
  quantity: toNumber(line.quantity),
  unit_price: toNumber(line.price),
  discount: toNumber(line.discount.value),
  discount_unit: line.discount.unit,
  ...(needsSerials && { serials: serialsOf(line) }),
});

/** What a piece brings in after the line's discount is less than what it cost. */
export const sellsAtLoss = (line: Line, lineTotal: number, cost: number) => {
  const count = toNumber(line.quantity);
  return count > 0 && line.price !== '' && lineTotal / count < cost;
};

type Terms = Pick<Contact | Company, 'payment_days' | 'credit_limit' | 'usual_discount'>;
export interface Debt {
  owed: number;
  limit: number | null;
  /** How many invoices should have been paid by now. */
  late?: number;
}

/** A person's own terms come before those of their company, as in create_document(). */
export const paymentDays = (contact?: Terms, company?: Terms) => contact?.payment_days ?? company?.payment_days ?? 0;
export const usualDiscount = (contact?: Terms, company?: Terms) => Number(contact?.usual_discount ?? 0) || Number(company?.usual_discount ?? 0);
export const goesOver = (debt: Debt, added: number) => debt.limit !== null && debt.owed + added > debt.limit;

// ── Finding a product ───────────────────────────────────────────────────────

/** "Thé Vert" and "the vert" are the same to someone who searches. */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();

export const matches = (query: string, ...texts: Array<string | null | undefined>) => {
  const text = fold(texts.filter(Boolean).join(' '));
  return fold(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
};

/** The product with exactly this barcode or reference. */
export const productByCode = (products: Product[], code: string) =>
  products.find((product) => product.barcode === code.trim() || fold(product.reference) === fold(code));

/** By name, reference or barcode. An exact code comes alone, so a barcode reader adds it with its Enter key. */
export function findProducts(products: Product[], query: string): Product[] {
  if (!query.trim()) return products;
  const exact = productByCode(products, query);
  return exact ? [exact] : products.filter((product) => matches(query, product.name, product.reference, product.barcode));
}

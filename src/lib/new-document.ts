import type { NewDocument, NewDocumentItem } from '../hooks/use-shop';
import type { Company, Contact, DiscountUnit, DocumentItem, DocumentWithDetails, Product, ShopDocument } from '../types/schema';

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

/** The lines of several delivery notes, with the same product at the same price on one line. */
export function mergeNotes(notes: DocumentWithDetails[]): Line[] {
  const merged = new Map<string, Line>();
  for (const line of notes.flatMap((note) => note.document_items.map(lineFrom))) {
    const { value, unit } = line.discount;
    const percent = unit === 'percent' ? value : '';
    // The key stays the same when another note is ticked, so what was typed on a line stays too.
    const key = ['note', line.productId ?? line.name, line.price, unit, percent].join('|');
    const before = merged.get(key);
    merged.set(key, {
      ...line,
      key,
      quantity: String(Number((toNumber(before?.quantity ?? '') + toNumber(line.quantity)).toFixed(3))),
      discount: { unit, value: percent || typed(toNumber(before?.discount.value ?? '') + toNumber(value)) },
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
  source?: ShopDocument | null;
  /** Only for a grouped invoice. */
  notes: ShopDocument[];
  usual: number;
}

/** The discount on the total before anyone types one: what was agreed on the earlier documents, or the customer's usual one. */
export function startingDiscount({ source, notes, usual }: DiscountContext): Discount {
  if (notes.length > 0) return { value: typed(notes.reduce((sum, note) => sum + Number(note.discount), 0)), unit: 'amount' };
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

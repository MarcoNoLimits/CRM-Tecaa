import { addDays } from 'date-fns';
import type { NewDocument } from '../hooks/use-shop';
import type { DiscountUnit, PaymentMethod, Product } from '../types/schema';
import { dayKey } from './dates';
import { documentTotals } from './pricing';

export interface SaleLine {
  key: string;
  /** null for a repair, a service or anything else that is not in the product list. */
  productId: string | null;
  /** Only used without a product, whose own name is shown otherwise. */
  name: string;
  quantity: number;
  /** As typed; null follows the product's price. */
  price: string | null;
  /** The pieces that were scanned or typed. The others get their number by themselves: see fillLines. */
  serials: string[];
}

export interface SaleCustomer {
  contactId: string | null;
  companyId: string | null;
  name: string;
}

/** The sale being made, as it is kept while the shopkeeper visits another screen. */
export interface Sale {
  /** Becomes the invoice's id, so a sale sent twice is recorded once. */
  id: string;
  lines: SaleLine[];
  customer: SaleCustomer | null;
  method: PaymentMethod | 'credit';
  /** What was typed; null follows the customer's usual discount. */
  discount: string | null;
  discountUnit: DiscountUnit;
  /** What the customer gives now. Empty means the exact amount; less leaves the rest on credit. */
  received: string;
  /** When the rest must be paid; null follows the customer's own delay. */
  days: number | null;
}

/** A sale put aside while someone else is served. */
export type HeldSale = Sale & { heldAt: number };

export const newSale = (): Sale => ({
  id: crypto.randomUUID(),
  lines: [],
  customer: null,
  method: 'cash',
  discount: null,
  discountUnit: 'percent',
  received: '',
  days: null,
});

type Stocked = Pick<Product, 'id' | 'stock' | 'has_serials'>;

/** The most that can be sold: what is left, in whole pieces when each has a serial number. */
export function mostOf(product: Stocked): number {
  const stock = Math.max(0, Number(product.stock));
  return product.has_serials ? Math.floor(stock) : stock;
}

export const quantityIn = (lines: SaleLine[], productId: string) => lines.find((line) => line.productId === productId)?.quantity ?? 0;

/** Sets how many of a product are in the sale, never more than what is left. 0 removes the line. */
export function setQuantity(lines: SaleLine[], product: Stocked, wanted: number): SaleLine[] {
  const quantity = Math.min(mostOf(product), product.has_serials ? Math.floor(wanted) : wanted);
  if (quantity <= 0) return lines.filter((line) => line.productId !== product.id);
  return lines.some((line) => line.productId === product.id)
    ? lines.map((line) => (line.productId === product.id ? { ...line, quantity, serials: line.serials.slice(0, quantity) } : line))
    : [...lines, { key: product.id, productId: product.id, name: '', quantity, price: null, serials: [] }];
}

/** Puts this very piece in the sale: in place of one whose number came by itself, else as one more piece. */
export function addSerial(lines: SaleLine[], product: Stocked, typed: string): SaleLine[] {
  const serial = typed.trim();
  const line = lines.find(({ productId }) => productId === product.id);
  if (!serial || line?.serials.includes(serial)) return lines;
  const next = line && line.serials.length < line.quantity ? lines : setQuantity(lines, product, (line?.quantity ?? 0) + 1);
  return next.map((l) => (l.productId === product.id && l.serials.length < l.quantity ? { ...l, serials: [...l.serials, serial] } : l));
}

/** A repair, a service, or something that is not in the product list. */
export const addFree = (lines: SaleLine[], name: string, price: string): SaleLine[] => [
  ...lines,
  { key: crypto.randomUUID(), productId: null, name: name.trim(), quantity: 1, price, serials: [] },
];

/** Changes one line; a quantity of 0 removes it. For a product's quantity use setQuantity, which knows the stock. */
export const changeLine = (lines: SaleLine[], key: string, values: Partial<Pick<SaleLine, 'price' | 'quantity' | 'serials'>>): SaleLine[] =>
  values.quantity !== undefined && values.quantity <= 0
    ? lines.filter((line) => line.key !== key)
    : lines.map((line) => (line.key === key ? { ...line, ...values } : line));

export type FullLine = SaleLine & {
  product: Product | null;
  /** The price of one piece, as a number. */
  unitPrice: number;
  /** One serial number per piece, for phones and computers. */
  pieces: string[];
  /** How many pieces have no number, because the shop never registered them. */
  missing: number;
};

/**
 * The lines with their product, price and serial numbers. A product deleted since then leaves the sale.
 * Each piece has one number and nobody chooses it: the piece scanned, else the next one in stock.
 */
export function fillLines(lines: SaleLine[], products: Product[], inStock: Map<string, string[]> = new Map()): FullLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  return lines.flatMap((line) => {
    const product = line.productId ? byId.get(line.productId) : null;
    if (product === undefined) return [];
    const wanted = product?.has_serials ? line.quantity : 0;
    const others = (inStock.get(line.productId ?? '') ?? []).filter((serial) => !line.serials.includes(serial));
    const pieces = [...line.serials, ...others].slice(0, wanted);
    return [
      {
        ...line,
        name: product?.name ?? line.name,
        product,
        unitPrice: Number(line.price ?? product?.price ?? 0),
        pieces,
        missing: wanted - pieces.length,
      },
    ];
  });
}

/** Sold for less than it cost. */
export const losesMoney = ({ product, unitPrice }: FullLine) => product !== null && unitPrice < Number(product.cost);

/** Everything the page shows and create_document needs, worked out from the sale. */
export function priceSale(sale: Sale, lines: FullLine[], usualDiscount: number, currency = 'XOF') {
  const usual = sale.discount === null && usualDiscount > 0;
  const discount = usual ? usualDiscount : Number(sale.discount ?? 0);
  const unit: DiscountUnit = usual ? 'percent' : sale.discountUnit;
  const totals = documentTotals(
    lines.map((line) => ({ quantity: line.quantity, unit_price: line.unitPrice })),
    discount,
    unit,
    currency,
  );
  const received = sale.method === 'credit' ? 0 : sale.received === '' ? totals.total : Number(sale.received);
  return {
    ...totals,
    discountValue: discount,
    discountUnit: unit,
    /** What goes on the invoice as paid now. */
    paid: Math.min(received, totals.total),
    /** What the customer still owes on this sale. */
    rest: Math.max(0, totals.total - received),
    /** More than the total: change to give back in cash, a mistake with any other method. */
    change: sale.method === 'cash' ? Math.max(0, received - totals.total) : 0,
    tooMuch: sale.method !== 'cash' && received > totals.total,
  };
}
export type SalePrice = ReturnType<typeof priceSale>;

/** Where the shopkeeper has to look, and why, as an English text for t(). */
export interface SaleProblem {
  where: 'price' | 'serial' | 'discount' | 'amount' | 'customer';
  /** The line it is about. */
  key?: string;
  text: string;
}

/** What stops this sale from being charged, or from becoming a quote. */
export function saleProblem(sale: Sale, lines: FullLine[], price: SalePrice, type: 'invoice' | 'quote' = 'invoice'): SaleProblem | null {
  const unpriced = lines.find((line) => line.price !== null && (line.price === '' || !Number.isFinite(line.unitPrice)));
  if (unpriced) return { where: 'price', key: unpriced.key, text: 'Write a price' };
  if (price.error) return { where: 'discount', text: price.error };
  if (type === 'quote') return sale.customer ? null : { where: 'customer', text: 'Choose a customer to continue.' };
  const unknown = lines.find((line) => line.missing > 0);
  if (unknown) return { where: 'serial', key: unknown.key, text: 'Give one serial number for each piece' };
  if (price.tooMuch) return { where: 'amount', text: 'The amount is more than the total.' };
  if (price.rest > 0 && !sale.customer) return { where: 'customer', text: 'Choose who will pay later.' };
  return null;
}

/** How long a quote is valid, in days. */
const QUOTE_DAYS = 30;

/** `days` is the delay for what is left to pay. */
export function saleDocument(sale: Sale, lines: FullLine[], price: SalePrice, days: number, type: 'invoice' | 'quote' = 'invoice'): NewDocument {
  const quote = type === 'quote';
  const paid = quote ? 0 : price.paid;
  return {
    p_id: sale.id,
    p_type: type,
    p_items: lines.map(({ product, name, quantity, unitPrice, pieces }) => ({
      product_id: product?.id ?? null,
      name,
      quantity,
      unit_price: unitPrice,
      ...(product?.has_serials && !quote && { serials: pieces }),
    })),
    p_contact: sale.customer?.contactId ?? null,
    p_company: sale.customer?.companyId ?? null,
    p_discount: price.discountValue,
    p_discount_unit: price.discountUnit,
    p_paid: paid,
    p_method: paid > 0 && sale.method !== 'credit' ? sale.method : null,
    ...((quote || price.rest > 0) && { p_due_date: dayKey(addDays(new Date(), quote ? QUOTE_DAYS : days)) }),
  };
}

import type { NewDocument } from '../hooks/use-shop';
import type { DiscountUnit, PaymentMethod, Product } from '../types/schema';
import { documentTotals } from './pricing';

export interface SaleLine {
  productId: string;
  quantity: number;
  /** One per piece, for phones and computers. */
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
  /** The cash handed over, to work out the change. Empty means the exact amount. */
  received: string;
}

export const newSale = (): Sale => ({
  id: crypto.randomUUID(),
  lines: [],
  customer: null,
  method: 'cash',
  discount: null,
  discountUnit: 'amount',
  received: '',
});

type Stocked = Pick<Product, 'id' | 'stock' | 'has_serials'>;

/** The most that can be sold: what is left, in whole pieces when each has a serial number. */
export function mostOf(product: Stocked): number {
  const stock = Math.max(0, Number(product.stock));
  return product.has_serials ? Math.floor(stock) : stock;
}

export const quantityIn = (lines: SaleLine[], productId: string) => lines.find((line) => line.productId === productId)?.quantity ?? 0;

/** Sets how many are in the sale, never more than what is left. 0 removes the line. */
export function setQuantity(lines: SaleLine[], product: Stocked, wanted: number): SaleLine[] {
  const quantity = Math.min(mostOf(product), product.has_serials ? Math.floor(wanted) : wanted);
  if (quantity <= 0) return lines.filter((line) => line.productId !== product.id);
  return lines.some((line) => line.productId === product.id)
    ? lines.map((line) => (line.productId === product.id ? { ...line, quantity, serials: line.serials.slice(0, quantity) } : line))
    : [...lines, { productId: product.id, quantity, serials: [] }];
}

export type FullLine = SaleLine & { product: Product };

/** The lines with their products. A product deleted since then leaves the sale. */
export function fillLines(lines: SaleLine[], products: Product[]): FullLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  return lines.flatMap((line) => {
    const product = byId.get(line.productId);
    return product ? [{ ...line, product }] : [];
  });
}

/** Everything the panel shows and create_document needs, worked out from the sale. */
export function priceSale(sale: Sale, lines: FullLine[], usualDiscount: number, currency = 'XOF') {
  const usual = sale.discount === null && usualDiscount > 0;
  const discount = usual ? usualDiscount : Number(sale.discount ?? 0);
  const unit: DiscountUnit = usual ? 'percent' : sale.discountUnit;
  const totals = documentTotals(
    lines.map((line) => ({ quantity: line.quantity, unit_price: Number(line.product.price) })),
    discount,
    unit,
    currency,
  );
  const received = sale.method === 'cash' && sale.received !== '' ? Number(sale.received) : totals.total;
  return {
    ...totals,
    discountValue: discount,
    discountUnit: unit,
    missing: Math.max(0, totals.total - received),
    change: Math.max(0, received - totals.total),
  };
}
export type SalePrice = ReturnType<typeof priceSale>;

/** What stops this sale from being charged, as an English text for t(). */
export function saleProblem(sale: Sale, lines: FullLine[], price: SalePrice): string | null {
  if (price.error) return price.error;
  for (const { product, quantity, serials } of lines) {
    if (!product.has_serials) continue;
    const given = serials.map((serial) => serial.trim()).filter(Boolean);
    if (given.length !== quantity) return 'Give one serial number for each piece';
    if (new Set(given).size !== quantity) return 'The same serial number is there twice';
  }
  if (sale.method === 'credit' && !sale.customer) return 'Choose who will pay later.';
  if (price.missing > 0) return 'The amount received is less than the total.';
  return null;
}

export function saleDocument(sale: Sale, lines: FullLine[], price: SalePrice): NewDocument {
  const credit = sale.method === 'credit';
  return {
    p_id: sale.id,
    p_type: 'invoice',
    p_items: lines.map(({ product, quantity, serials }) => ({
      product_id: product.id,
      name: product.name,
      quantity,
      unit_price: Number(product.price),
      ...(product.has_serials && { serials: serials.map((serial) => serial.trim()) }),
    })),
    p_contact: sale.customer?.contactId ?? null,
    p_company: sale.customer?.companyId ?? null,
    p_discount: price.discountValue,
    p_discount_unit: price.discountUnit,
    p_paid: credit ? 0 : price.total,
    p_method: sale.method === 'credit' ? null : sale.method,
  };
}

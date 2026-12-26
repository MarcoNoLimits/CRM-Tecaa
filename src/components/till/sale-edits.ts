import type { SaleLine } from '../../lib/cart';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';

/** The price to keep once the field is left. Empty goes back to the product's price, or to the one before for a line without product. */
export function settledPrice(typed: string | null, before: string | null, product: Pick<Product, 'price'> | null): string | null {
  if (typed === null) return null;
  if (typed === '' || !Number.isFinite(Number(typed))) return product ? null : before;
  return product && Number(typed) === Number(product.price) ? null : typed;
}

/** Undoes a removal: the line comes back where it was. */
export const putBack = (lines: SaleLine[], line: SaleLine, at: number): SaleLine[] => [...lines.slice(0, at), line, ...lines.slice(at)];

/** What a sale on hold is called: its customer, else what is in it. */
export function heldName(customer: string | undefined, products: string[]): string {
  if (customer) return customer;
  const [name = t('Sale'), ...others] = products;
  return others.length > 0 ? t('{name} and {count} other|{name} and {count} others', { name, count: others.length }) : name;
}

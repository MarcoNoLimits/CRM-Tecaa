import type { DiscountUnit } from '../types/schema';

// The same arithmetic as round_money() and discount_amount() in 0006_design_crm.sql. Screens use it to
// show a total while someone types; the total that is saved is always the one the database works out.

export interface PricedLine {
  quantity: number;
  unit_price: number;
  discount?: number | null;
  discount_unit?: DiscountUnit | null;
}

/** Francs and kwanzas have no cents. Halves round away from zero, as in Postgres. */
export function roundMoney(amount: number, currency = 'XOF'): number {
  const factor = currency === 'EUR' || currency === 'USD' ? 100 : 1;
  // toFixed removes noise such as 14.499999999999998 before rounding. Adding 0 turns -0 into 0.
  return (Math.sign(amount) * Math.round(Number((Math.abs(amount) * factor).toFixed(6)))) / factor + 0;
}

export const TOO_MUCH_DISCOUNT = 'The discount is larger than the total';

/** The money a discount takes off, never more than the amount itself. */
function cut(gross: number, value: number, unit: DiscountUnit, currency: string) {
  const amount = roundMoney(unit === 'percent' ? (gross * value) / 100 : value, currency);
  const invalid = value < 0 ? 'Invalid discount' : amount > gross || (unit === 'percent' && value > 100) ? TOO_MUCH_DISCOUNT : null;
  return { amount: Math.min(gross, Math.max(0, amount)), error: invalid };
}

export interface Totals {
  lines: Array<{ gross: number; discount: number; total: number }>;
  /** Before any discount. */
  gross: number;
  /** Taken off the total, after the discounts on lines. */
  discount: number;
  total: number;
  /** An English text for t() when the database would refuse this document. */
  error: string | null;
}

export function documentTotals(items: PricedLine[], discount = 0, unit: DiscountUnit = 'amount', currency = 'XOF'): Totals {
  let error: string | null = null;
  const lines = items.map((item) => {
    // A quantity has 3 decimals and a price 2: rounded first, as they are when saved.
    const gross = roundMoney(Number(item.quantity.toFixed(3)) * roundMoney(item.unit_price, 'EUR'), currency);
    const off = cut(gross, roundMoney(item.discount ?? 0, 'EUR'), item.discount_unit ?? 'amount', currency);
    error ??= off.error;
    return { gross, discount: off.amount, total: roundMoney(gross - off.amount, currency) };
  });
  const gross = lines.reduce((sum, line) => sum + line.gross, 0);
  const net = lines.reduce((sum, line) => sum + line.total, 0);
  const off = cut(net, roundMoney(discount, 'EUR'), unit, currency);
  return {
    lines,
    gross: roundMoney(gross, currency),
    discount: off.amount,
    total: roundMoney(net - off.amount, currency),
    error: error ?? off.error,
  };
}

/** What a reference starts with: "Clé USB 64 Go" gives CLE. */
export const referencePrefix = (name: string) =>
  name.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'PRO';

/** The reference the database would give a new product, to show before saving. */
export function nextReference(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const prefix = referencePrefix(name);
  let n = 1;
  while (used.has(`${prefix}-${String(n).padStart(3, '0')}`)) n++;
  return `${prefix}-${String(n).padStart(3, '0')}`;
}

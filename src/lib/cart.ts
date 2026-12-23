import type { Product } from '../types/schema';

export interface CartLine {
  product: Product;
  quantity: number;
  price: number;
}

export function addToCart(lines: CartLine[], product: Product): CartLine[] {
  return lines.some((line) => line.product.id === product.id)
    ? lines.map((line) => (line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line))
    : [...lines, { product, quantity: 1, price: product.price }];
}

export function setQuantity(lines: CartLine[], productId: string, quantity: number): CartLine[] {
  return quantity > 0
    ? lines.map((line) => (line.product.id === productId ? { ...line, quantity } : line))
    : lines.filter((line) => line.product.id !== productId);
}

export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + Math.round(line.quantity * line.price * 100) / 100, 0);

const NOTES = [500, 1000, 2000, 5000, 10000];

/** Amounts a customer is likely to hand over: the next round sums above the total. */
export function cashSuggestions(total: number): number[] {
  const amounts = NOTES.map((note) => Math.ceil(total / note) * note).filter((amount) => amount > total);
  return [...new Set(amounts)].sort((a, b) => a - b).slice(0, 3);
}

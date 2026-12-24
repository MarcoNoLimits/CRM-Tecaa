import type { Product } from '../types/schema';
import type { NewDelivery } from '../hooks/use-shop';
import { isDemo } from './demo/mode';
import { roundMoney } from './pricing';

/** One product of a delivery, as typed. */
export interface RestockLine {
  product_id: string;
  quantity: string;
  cost: string;
  price: string;
  /** Serial numbers, one per line of text. */
  serials: string;
}

export interface RestockDraft {
  /** The delivery's id, kept with the draft so sending it twice records it once. */
  id: string;
  lines: RestockLine[];
  supplier: string;
  invoice: string;
  paid: boolean;
  /** A barcode the shop did not know: its product is added here once it has been created. */
  waiting: string | null;
}

export const newDraft = (): RestockDraft => ({
  id: crypto.randomUUID(),
  lines: [],
  supplier: '',
  invoice: '',
  paid: true,
  waiting: null,
});

// The demo and a real shop can be open one after the other in the same tab.
const DRAFT_KEY = isDemo ? 'crm-restock-demo' : 'crm-restock';

export function loadDraft(): RestockDraft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as RestockDraft | null;
    if (saved?.id && Array.isArray(saved.lines)) return { ...newDraft(), ...saved };
  } catch {
    // Unreadable or no storage: start empty.
  }
  return newDraft();
}

export function forgetDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // No storage, nothing to forget.
  }
}

export function saveDraft(draft: RestockDraft) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Without storage the draft lasts as long as the screen.
  }
}

/** Adds a product, or finds its line. A scan counts one piece; otherwise the quantity is left to type. */
export function addProduct(lines: RestockLine[], product: Product, scanned = false): RestockLine[] {
  if (!lines.some((line) => line.product_id === product.id)) {
    const cost = Number(product.cost);
    return [
      ...lines,
      { product_id: product.id, quantity: scanned ? '1' : '', cost: cost > 0 ? String(cost) : '', price: String(Number(product.price)), serials: '' },
    ];
  }
  if (!scanned) return lines;
  return lines.map((line) => (line.product_id === product.id ? { ...line, quantity: String((toNumber(line.quantity) ?? 0) + 1) } : line));
}

const toNumber = (typed: string) => (typed.trim() && Number.isFinite(Number(typed)) ? Number(typed) : null);

export const serialList = (text: string) =>
  text
    .split(/\r?\n/)
    .map((serial) => serial.trim())
    .filter(Boolean);

/** What a line does to the stock and the prices, and what is still wrong with it. */
export function readLine(line: RestockLine, product: Product, currency = 'XOF') {
  const quantity = toNumber(line.quantity) ?? 0;
  const cost = toNumber(line.cost);
  const price = toNumber(line.price);
  const serials = product.has_serials ? serialList(line.serials) : [];
  const stock = Number(product.stock);
  const lastCost = Number(product.cost);
  const oldPrice = Number(product.price);
  return {
    quantity,
    cost,
    price,
    serials,
    total: roundMoney(quantity * (cost ?? 0), currency),
    stock,
    // Three decimals, as the database keeps them: 0.1 + 0.2 is not 0.3 here.
    stockAfter: Number((stock + quantity).toFixed(3)),
    /** Per piece; negative is a loss. */
    profit: cost === null || price === null ? null : Number((price - cost).toFixed(2)),
    /** The last buying price, when it was another one. */
    lastCost: lastCost > 0 && cost !== null && cost !== lastCost ? lastCost : null,
    oldPrice: price !== null && price !== oldPrice ? oldPrice : null,
    repeatedSerial: serials.find((serial, index) => serials.indexOf(serial) !== index) ?? null,
    /** Above zero: numbers still to type. Below zero: too many. */
    missingSerials: product.has_serials ? quantity - serials.length : 0,
  };
}
export type LineReading = ReturnType<typeof readLine>;

export const isComplete = (line: LineReading) =>
  line.quantity > 0 && line.cost !== null && line.price !== null && !line.repeatedSerial && line.missingSerials === 0;

export const deliveryItems = (rows: Array<{ product: Product; reading: LineReading }>): NewDelivery['p_items'] =>
  rows.map(({ product, reading }) => ({
    product_id: product.id,
    quantity: reading.quantity,
    unit_cost: reading.cost ?? 0,
    unit_price: reading.price ?? Number(product.price),
    ...(product.has_serials && { serials: reading.serials }),
  }));

const simple = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** The product with exactly this barcode or reference. */
export const findByCode = (products: Product[], code: string) =>
  products.find((product) => product.barcode === code.trim()) ?? products.find((product) => simple(product.reference) === simple(code));

/** Products whose name, reference or barcode has every word typed, accents and capitals aside. */
export function searchProducts(products: Product[], typed: string, limit = 8): Product[] {
  const words = simple(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return products
    .filter((product) => {
      const text = simple(`${product.name} ${product.reference} ${product.barcode ?? ''}`);
      return words.every((word) => text.includes(word));
    })
    .slice(0, limit);
}

import { describe, expect, it } from 'vitest';
import type { DocumentItem, DocumentWithDetails, LeftOn, Product } from '../types/schema';
import {
  addProduct,
  changeLine,
  documentType,
  findProducts,
  freeLine,
  goesOver,
  kindFrom,
  type Line,
  lineProblems,
  linesFrom,
  mergeNotes,
  paymentDays,
  remainingLines,
  sellsAtLoss,
  startingDiscount,
  toItem,
  usualDiscount,
  whatRemains,
} from './new-document';
import { documentTotals } from './pricing';

const product = (values: Partial<Product>) =>
  ({ id: 'p1', name: 'Écran 22 pouces', reference: 'ECR-001', barcode: '2000000000017', price: 1000, cost: 780, stock: 5, ...values }) as Product;
const item = (values: Partial<DocumentItem>) =>
  ({ id: crypto.randomUUID(), product_id: 'p1', name: 'Clé USB 64 Go', quantity: 2, unit_price: 14500, discount_value: 0, discount_unit: 'amount', ...values }) as DocumentItem;
const note = (items: DocumentItem[], values: Partial<DocumentWithDetails> = {}) =>
  ({ id: crypto.randomUUID(), type: 'delivery_note', status: 'issued', discount: 0, discount_value: 0, document_items: items, ...values }) as DocumentWithDetails;
const line = (values: Partial<Line>): Line => ({ ...freeLine('Livraison', '5000'), ...values });

describe('kinds', () => {
  it('reads the address and falls back to an invoice', () => {
    expect([kindFrom('grouped'), kindFrom('credit_note'), kindFrom(null)]).toEqual(['grouped', 'invoice', 'invoice']);
    expect([documentType('paid'), documentType('grouped'), documentType('order')]).toEqual(['invoice', 'invoice', 'order']);
  });
});

describe('lines', () => {
  it('adds one more when the product is already there', () => {
    const lines = addProduct(addProduct([], product({})), product({}));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ productId: 'p1', quantity: '2', price: '1000' });
  });

  it('copies the lines of a document, with amounts that arrive as text', () => {
    const copied = linesFrom(note([item({ quantity: '2.000', unit_price: '14500.00', discount_value: '5.00', discount_unit: 'percent' } as never)]));
    expect(copied[0]).toMatchObject({ quantity: '2', price: '14500', discount: { value: '5', unit: 'percent' } });
  });

  it('puts the same product at the same price of several notes on one line', () => {
    const notes = [
      note([item({}), item({ product_id: 'p2', name: 'Souris USB', unit_price: 6500 })]),
      note([item({ quantity: 3 }), item({ quantity: 1, unit_price: 14000 })]),
    ];
    expect(mergeNotes(notes).map(({ name, quantity, price }) => [name, quantity, price])).toEqual([
      ['Clé USB 64 Go', '5', '14500'],
      ['Souris USB', '2', '6500'],
      ['Clé USB 64 Go', '1', '14000'],
    ]);
  });

  it('keeps the total of the notes when their lines have discounts', () => {
    const notes = [
      note([item({ discount_value: 1000 }), item({ product_id: 'p2', discount_value: 10, discount_unit: 'percent' })]),
      note([item({ discount_value: 500 }), item({ product_id: 'p2', discount_value: 10, discount_unit: 'percent' })]),
    ];
    const merged = mergeNotes(notes);
    // Percentages stay apart: each note rounded its own.
    expect(merged).toHaveLength(3);
    expect(documentTotals(merged.map((l) => toItem(l, false))).total).toBe(58000 - 1500 + 58000 * 0.9);
  });

  it('never charges one franc more than the notes', () => {
    const one = () => note([item({ quantity: 1, unit_price: 333, discount_value: 5, discount_unit: 'percent' })]);
    const merged = mergeNotes([one(), one(), one()]);
    expect(documentTotals(merged.map((l) => toItem(l, false))).total).toBe(948);
  });
});

describe('an order taken in several times', () => {
  const order = note([item({ id: 'a', quantity: 3, unit_price: 1000, discount_value: 100 }), item({ id: 'b', product_id: 'p2', quantity: 10, unit_price: 333, discount_value: 5, discount_unit: 'percent' })], {
    type: 'order',
    discount: 1000,
    discount_value: 1000,
    discount_unit: 'amount',
  });
  const left = (a: number, b: number): LeftOn[] => [
    { document_id: order.id, product_id: 'p1', name: 'Clé USB 64 Go', quantity: a },
    { document_id: order.id, product_id: 'p2', name: 'Clé USB 64 Go', quantity: b },
  ];
  /** Takes these quantities of what is left, as the form does. */
  const take = (rest: LeftOn[], counts: Record<string, number>, currency: string) => {
    const lines = remainingLines(order, rest, currency)
      .map((one) => changeLine(one, { quantity: String(counts[one.key] ?? 0) }, currency))
      .filter((one) => one.quantity !== '0');
    return { lines, discount: Number(startingDiscount({ source: order, notes: [], usual: 0, left: rest, lines, currency }).value) };
  };

  it.each(['XOF', 'EUR'])('shares the discounts in money, down to the last cent (%s)', (currency) => {
    const steps = [take(left(3, 10), { a: 1, b: 3 }, currency), take(left(2, 7), { a: 1, b: 7 }, currency), take(left(1, 0), { a: 1 }, currency)];
    const onLines = steps.flatMap(({ lines }) => lines.filter((one) => one.key === 'a').map((one) => Number(one.discount.value)));
    expect(onLines.reduce((sum, value) => sum + value, 0)).toBeCloseTo(100, 6);
    expect(steps.reduce((sum, { discount }) => sum + discount, 0)).toBeCloseTo(1000, 6);
    expect(steps.every(({ discount }) => discount > 0)).toBe(true);
  });

  it('starts with what is left and says when nothing is', () => {
    expect(remainingLines(order, left(2, 0), 'XOF').map(({ key, quantity }) => [key, quantity])).toEqual([['a', '2']]);
    expect([whatRemains(order, []), whatRemains(order, left(2, 0)), whatRemains(order, left(0, 0))]).toEqual(['all', 'part', 'none']);
  });

  it('keeps a discount typed by hand when the quantity changes', () => {
    const [first] = remainingLines(order, left(3, 10), 'XOF');
    const typed = changeLine(first, { discount: { value: '40', unit: 'amount' } }, 'XOF');
    expect(changeLine(typed, { quantity: '1' }, 'XOF').discount.value).toBe('40');
  });
});

describe('discount on the total', () => {
  it('follows the notes, then the document it came from, then the customer', () => {
    const source = note([], { discount_value: 5, discount_unit: 'percent' });
    expect(startingDiscount({ source, notes: [note([item({})], { discount: 200 }), note([item({})], { discount: 300 })], usual: 5 })).toEqual({ value: '500', unit: 'amount' });
    expect(startingDiscount({ source, notes: [], usual: 10 })).toEqual({ value: '5', unit: 'percent' });
    expect(startingDiscount({ notes: [], usual: 10 })).toEqual({ value: '10', unit: 'percent' });
  });
});

describe('what is missing on a line', () => {
  it('asks for a name, a quantity and a price', () => {
    expect(lineProblems(line({ name: ' ', quantity: '', price: '' }), false)).toEqual({ name: 'Write a name', quantity: 'Write a quantity', price: 'Write a price' });
    expect(lineProblems(line({ price: '0' }), false)).toEqual({});
  });

  it('asks for a different serial number for each piece', () => {
    expect(lineProblems(line({ quantity: '2', serials: ['A1'] }), true).serials).toBe('Give one serial number for each piece');
    expect(lineProblems(line({ quantity: '2', serials: ['A1', ' A1 '] }), true).serials).toBe('The same serial number is written twice');
    expect(lineProblems(line({ quantity: '1.5' }), true).quantity).toBe('Write a whole number');
    expect(lineProblems(line({ quantity: '2', serials: ['A1', 'A2'] }), true)).toEqual({});
  });

  it('sends only the serial numbers of the pieces sold', () => {
    const sold = line({ quantity: '1', serials: ['A1', 'A2'] });
    expect(toItem(sold, true).serials).toEqual(['A1']);
    expect(toItem(sold, false)).not.toHaveProperty('serials');
  });

  it('warns when a piece brings in less than it cost, discount included', () => {
    const sold = line({ quantity: '2', price: '1000' });
    expect(sellsAtLoss(sold, 2000, 780)).toBe(false);
    expect(sellsAtLoss(sold, 1500, 780)).toBe(true);
  });
});

describe('the customer', () => {
  const terms = { payment_days: null, credit_limit: null, usual_discount: 0 };
  it('uses the terms of the person before those of the company', () => {
    expect(paymentDays({ ...terms, payment_days: 0 }, { ...terms, payment_days: 30 })).toBe(0);
    expect(paymentDays(terms, { ...terms, payment_days: 30 })).toBe(30);
    expect(usualDiscount(terms, { ...terms, usual_discount: 5 })).toBe(5);
  });
  it('may reach the limit but not pass it', () => {
    expect([goesOver({ owed: 60, limit: 100 }, 40), goesOver({ owed: 60, limit: 100 }, 41), goesOver({ owed: 60, limit: null }, 1000)]).toEqual([false, true, false]);
  });
});

describe('finding a product', () => {
  const screen = product({});
  const key = product({ id: 'p2', name: 'Clé USB 64 Go', reference: 'CLE-001', barcode: '2000000000024' });
  const all = [screen, key];
  it('ignores accents, case and word order', () => {
    expect(findProducts(all, '22 ECRAN')).toEqual([screen]);
    expect(findProducts(all, '  ')).toEqual(all);
    expect(findProducts(all, 'savon')).toEqual([]);
  });
  it('gives one product for an exact barcode or reference', () => {
    expect(findProducts(all, '2000000000024')).toEqual([key]);
    expect(findProducts(all, 'ecr-001')).toEqual([screen]);
  });
});

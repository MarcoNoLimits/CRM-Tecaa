import { addDays } from 'date-fns';
import { describe, expect, it } from 'vitest';
import type { Product } from '../types/schema';
import {
  addFree,
  addSerial,
  changeLine,
  fillLines,
  losesMoney,
  newSale,
  priceSale,
  type Sale,
  type SaleLine,
  saleDocument,
  saleProblem,
  setQuantity,
} from './cart';
import { dayKey } from './dates';

const product = (id: string, values: Partial<Product> = {}) =>
  ({ id, name: id, price: 650, cost: 500, stock: 6, has_serials: false, ...values }) as Product;
const mouse = product('mouse');
const phone = product('phone', { price: 68000, cost: 59000, stock: 2, has_serials: true });
const products = [mouse, phone];
const inStock = new Map([['phone', ['A', 'B']]]);
const line = (id: string, quantity: number, values: Partial<SaleLine> = {}): SaleLine => ({
  key: id,
  productId: id,
  name: '',
  quantity,
  price: null,
  serials: [],
  ...values,
});

const make = (values: Partial<Sale>, usual = 0, type: 'invoice' | 'quote' = 'invoice') => {
  const sale = { ...newSale(), ...values };
  const lines = fillLines(sale.lines, products, inStock);
  const price = priceSale(sale, lines, usual);
  return { sale, lines, price, problem: saleProblem(sale, lines, price, type)?.text ?? null, doc: saleDocument(sale, lines, price, 15, type) };
};
const four = [line('mouse', 4)];
const awa = { contactId: 'c', companyId: null, name: 'Awa' };

describe('setQuantity', () => {
  it('adds, changes and removes a line', () => {
    const one = setQuantity([], mouse, 1);
    expect(one).toEqual([line('mouse', 1)]);
    expect(setQuantity(one, mouse, 2.5)[0].quantity).toBe(2.5);
    expect(setQuantity(one, mouse, 0)).toEqual([]);
  });

  it('never sells more than what is left', () => {
    expect(setQuantity([], mouse, 10)[0].quantity).toBe(6);
    expect(setQuantity([], product('out', { stock: 0 }), 1)).toEqual([]);
    expect(setQuantity([], product('text', { stock: '3' as unknown as number }), 5)[0].quantity).toBe(3);
  });

  it('sells whole pieces and drops extra serial numbers, but keeps the price typed', () => {
    expect(setQuantity([line('phone', 2, { serials: ['A', 'B'], price: '60000' })], phone, 1.5)).toEqual([
      line('phone', 1, { serials: ['A'], price: '60000' }),
    ]);
  });
});

describe('serial numbers', () => {
  const pieces = (lines: SaleLine[]) => fillLines(lines, products, inStock)[0].pieces;

  it('come by themselves, one for each piece', () => {
    expect(pieces([line('phone', 1)])).toEqual(['A']);
    expect(pieces([line('phone', 2)])).toEqual(['A', 'B']);
  });

  it('are those of the pieces scanned', () => {
    const scanned = addSerial(setQuantity([], phone, 1), phone, ' B ');
    expect(scanned).toEqual([line('phone', 1, { serials: ['B'] })]);
    expect(pieces(scanned)).toEqual(['B']);
    expect(addSerial(scanned, phone, 'B')).toBe(scanned);
    const two = addSerial(scanned, phone, 'A');
    expect(two).toEqual([line('phone', 2, { serials: ['B', 'A'] })]);
    // The stock is 2.
    expect(addSerial(two, phone, 'C')).toEqual(two);
    expect(addSerial([], phone, 'A')).toEqual([line('phone', 1, { serials: ['A'] })]);
  });

  it('are asked only for pieces the shop never registered', () => {
    const lines = fillLines([line('phone', 2)], products, new Map([['phone', ['A']]]));
    expect(lines[0]).toMatchObject({ pieces: ['A'], missing: 1 });
    expect(fillLines([line('mouse', 2)], products)[0]).toMatchObject({ pieces: [], missing: 0 });
  });
});

it('forgets products that no longer exist, and keeps services', () => {
  const lines = fillLines(addFree([...four, line('gone', 1)], ' Repair ', '15000'), products);
  expect(lines.map(({ name, unitPrice }) => [name, unitPrice])).toEqual([
    ['mouse', 650],
    ['Repair', 15000],
  ]);
});

it('changes a price, and says when it loses money', () => {
  const cheap = changeLine(four, 'mouse', { price: '400' });
  expect(make({ lines: cheap }).price.total).toBe(1600);
  expect(losesMoney(fillLines(cheap, products)[0])).toBe(true);
  expect(losesMoney(fillLines(four, products)[0])).toBe(false);
  expect(changeLine(four, 'mouse', { quantity: 0 })).toEqual([]);
});

describe('priceSale', () => {
  it('uses the usual discount of the customer until another one is typed', () => {
    expect(make({ lines: four }, 5).price).toMatchObject({ gross: 2600, discount: 130, total: 2470 });
    expect(make({ lines: four, discount: '', discountUnit: 'percent' }, 5).price.total).toBe(2600);
    expect(make({ lines: four, discount: '100', discountUnit: 'amount' }, 5).price.total).toBe(2500);
  });

  it('works out the change in cash, and what is left to pay', () => {
    expect(make({ lines: four, received: '5000' }).price).toMatchObject({ paid: 2600, change: 2400, rest: 0 });
    expect(make({ lines: four, received: '2000' }).price).toMatchObject({ paid: 2000, change: 0, rest: 600 });
    expect(make({ lines: four, received: '1000', method: 'wave' }).price).toMatchObject({ paid: 1000, rest: 1600 });
    expect(make({ lines: four, received: '5000', method: 'credit' }).price).toMatchObject({ paid: 0, rest: 2600 });
  });
});

describe('saleProblem', () => {
  it('lets a simple sale through', () => expect(make({ lines: four }).problem).toBeNull());

  it('asks who will pay the rest', () => {
    expect(make({ lines: four, method: 'credit' }).problem).toBe('Choose who will pay later.');
    expect(make({ lines: four, received: '100' }).problem).toBe('Choose who will pay later.');
    expect(make({ lines: four, received: '100', customer: awa }).problem).toBeNull();
  });

  it('refuses more than the total, except in cash', () => {
    expect(make({ lines: four, received: '5000', method: 'wave' }).problem).toBe('The amount is more than the total.');
    expect(make({ lines: four, received: '5000' }).problem).toBeNull();
  });

  it('refuses a missing number, an empty price and too large a discount', () => {
    expect(make({ lines: [line('phone', 3)] }).problem).toBe('Give one serial number for each piece');
    expect(make({ lines: [line('mouse', 1, { price: '' })] }).problem).toBe('Write a price');
    expect(make({ lines: four, discount: '9000', discountUnit: 'amount' }).problem).toBe('The discount is larger than the total');
  });

  it('only wants a customer for a quote', () => {
    expect(make({ lines: [line('phone', 3)] }, 0, 'quote').problem).toBe('Choose a customer to continue.');
    expect(make({ lines: [line('phone', 3)], customer: awa }, 0, 'quote').problem).toBeNull();
  });
});

describe('saleDocument', () => {
  it('pays in full, whatever cash was handed over', () => {
    const { sale, doc } = make({ lines: four, received: '5000' });
    expect(doc).toMatchObject({ p_id: sale.id, p_type: 'invoice', p_paid: 2600, p_method: 'cash', p_contact: null });
    expect(doc.p_items).toEqual([{ product_id: 'mouse', name: 'mouse', quantity: 4, unit_price: 650 }]);
    expect(doc).not.toHaveProperty('p_due_date');
  });

  it('pays a part, and says when the rest is due', () => {
    expect(make({ lines: four, received: '1000', customer: awa }).doc).toMatchObject({
      p_paid: 1000,
      p_method: 'cash',
      p_due_date: dayKey(addDays(new Date(), 15)),
    });
  });

  it('pays nothing on credit, and sends the serial numbers', () => {
    const { doc } = make({ lines: [line('phone', 1)], method: 'credit', customer: awa }, 5);
    expect(doc).toMatchObject({ p_paid: 0, p_method: null, p_contact: 'c', p_discount: 5, p_discount_unit: 'percent' });
    expect(doc.p_items[0].serials).toEqual(['A']);
  });

  it('makes a quote without payment or serial numbers', () => {
    const { doc } = make({ lines: [line('phone', 1)], received: '1000', customer: awa }, 0, 'quote');
    expect(doc).toMatchObject({ p_type: 'quote', p_paid: 0, p_method: null });
    expect(doc.p_items[0]).not.toHaveProperty('serials');
  });
});

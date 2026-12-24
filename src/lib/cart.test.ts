import { describe, expect, it } from 'vitest';
import type { Product } from '../types/schema';
import { fillLines, newSale, priceSale, saleDocument, saleProblem, setQuantity, type Sale } from './cart';

const product = (id: string, values: Partial<Product> = {}) =>
  ({ id, name: id, price: 650, stock: 6, has_serials: false, ...values }) as Product;
const sugar = product('sugar');
const phone = product('phone', { price: 68000, stock: 2, has_serials: true });
const products = [sugar, phone];

const make = (values: Partial<Sale>, usual = 0) => {
  const sale = { ...newSale(), ...values };
  const lines = fillLines(sale.lines, products);
  const price = priceSale(sale, lines, usual);
  return { sale, lines, price, problem: saleProblem(sale, lines, price), doc: saleDocument(sale, lines, price) };
};
const four = [{ productId: 'sugar', quantity: 4, serials: [] }];

describe('setQuantity', () => {
  it('adds, changes and removes a line', () => {
    const one = setQuantity([], sugar, 1);
    expect(one).toEqual([{ productId: 'sugar', quantity: 1, serials: [] }]);
    expect(setQuantity(one, sugar, 2.5)[0].quantity).toBe(2.5);
    expect(setQuantity(one, sugar, 0)).toEqual([]);
  });

  it('never sells more than what is left', () => {
    expect(setQuantity([], sugar, 10)[0].quantity).toBe(6);
    expect(setQuantity([], product('out', { stock: 0 }), 1)).toEqual([]);
    expect(setQuantity([], product('text', { stock: '3' as unknown as number }), 5)[0].quantity).toBe(3);
  });

  it('sells whole pieces and drops extra serial numbers', () => {
    const lines = [{ productId: 'phone', quantity: 2, serials: ['A', 'B'] }];
    expect(setQuantity(lines, phone, 1.5)).toEqual([{ productId: 'phone', quantity: 1, serials: ['A'] }]);
  });
});

it('forgets products that no longer exist', () => {
  expect(fillLines([...four, { productId: 'gone', quantity: 1, serials: [] }], products)).toHaveLength(1);
});

describe('priceSale', () => {
  it('uses the usual discount of the customer until another one is typed', () => {
    expect(make({ lines: four }, 5).price).toMatchObject({ gross: 2600, discount: 130, total: 2470 });
    expect(make({ lines: four, discount: '', discountUnit: 'percent' }, 5).price.total).toBe(2600);
    expect(make({ lines: four, discount: '100', discountUnit: 'amount' }, 5).price.total).toBe(2500);
  });

  it('works out the change, for cash only', () => {
    expect(make({ lines: four, received: '5000' }).price).toMatchObject({ change: 2400, missing: 0 });
    expect(make({ lines: four, received: '2000' }).price).toMatchObject({ change: 0, missing: 600 });
    expect(make({ lines: four, received: '5000', method: 'wave' }).price.change).toBe(0);
  });
});

describe('saleProblem', () => {
  it('lets a simple sale through', () => expect(make({ lines: four }).problem).toBeNull());

  it('asks for a customer on credit', () => {
    expect(make({ lines: four, method: 'credit' }).problem).toBe('Choose who will pay later.');
    expect(make({ lines: four, method: 'credit', customer: { contactId: 'c', companyId: null, name: 'Awa' } }).problem).toBeNull();
  });

  it('asks for one different serial number for each piece', () => {
    const sell = (serials: string[]) => make({ lines: [{ productId: 'phone', quantity: 2, serials }] }).problem;
    expect(sell(['A', ' '])).toBe('Give one serial number for each piece');
    expect(sell(['A', 'A '])).toBe('The same serial number is there twice');
    expect(sell(['A', 'B'])).toBeNull();
  });

  it('refuses too little cash and too large a discount', () => {
    expect(make({ lines: four, received: '100' }).problem).toBe('The amount received is less than the total.');
    expect(make({ lines: four, discount: '9000', discountUnit: 'amount' }).problem).toBe('The discount is larger than the total');
  });
});

describe('saleDocument', () => {
  it('pays in full, whatever cash was handed over', () => {
    const { sale, doc } = make({ lines: four, received: '5000' });
    expect(doc).toMatchObject({ p_id: sale.id, p_type: 'invoice', p_paid: 2600, p_method: 'cash', p_contact: null });
    expect(doc.p_items).toEqual([{ product_id: 'sugar', name: 'sugar', quantity: 4, unit_price: 650 }]);
  });

  it('pays nothing on credit, and sends the serial numbers', () => {
    const customer = { contactId: 'c', companyId: null, name: 'Awa' };
    const { doc } = make({ lines: [{ productId: 'phone', quantity: 1, serials: [' A '] }], method: 'credit', customer }, 5);
    expect(doc).toMatchObject({ p_paid: 0, p_method: null, p_contact: 'c', p_discount: 5, p_discount_unit: 'percent' });
    expect(doc.p_items[0].serials).toEqual(['A']);
  });
});

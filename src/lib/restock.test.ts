import { beforeEach, describe, expect, it } from 'vitest';
import type { Product } from '../types/schema';
import { addProduct, deliveryItems, findByCode, isComplete, loadDraft, newDraft, readLine, saveDraft, searchProducts } from './restock';

const mouse = { id: 'mouse', name: 'Souris USB', reference: 'SOU-001', barcode: '6001', price: 650, cost: 540, stock: 6, low_stock: 10, has_serials: false } as Product;
const phone = { ...mouse, id: 'phone', name: 'Téléphone 4G', reference: 'TEL-001', barcode: null, price: 65000, cost: 0, stock: 0, has_serials: true } as Product;
const line = { product_id: 'mouse', quantity: '30', cost: '580', price: '650', serials: '' };

describe('adding products', () => {
  it('starts from the last prices and leaves the quantity to type', () => {
    expect(addProduct([], mouse)).toEqual([{ product_id: 'mouse', quantity: '', cost: '540', price: '650', serials: '' }]);
    expect(addProduct([], phone)[0].cost).toBe('');
  });

  it('counts one more at each scan and never makes a second line', () => {
    const once = addProduct([], mouse, true);
    expect(once[0].quantity).toBe('1');
    expect(addProduct(once, mouse, true)).toMatchObject([{ quantity: '2' }]);
    expect(addProduct(once, mouse)).toBe(once);
  });
});

describe('reading a line', () => {
  it('works out the total, the stock and the profit', () => {
    expect(readLine(line, mouse)).toMatchObject({ total: 17400, stock: 6, stockAfter: 36, profit: 70, lastCost: 540, oldPrice: null });
  });

  it('accepts amounts that Supabase returns as strings', () => {
    const product = { ...mouse, stock: '6', cost: '580.00', price: '650.00' } as unknown as Product;
    expect(readLine(line, product)).toMatchObject({ stockAfter: 36, lastCost: null, oldPrice: null });
  });

  it('shows a loss and the price it replaces', () => {
    expect(readLine({ ...line, price: '500' }, mouse)).toMatchObject({ profit: -80, oldPrice: 650 });
  });

  it('is complete only with a quantity and both prices', () => {
    expect(isComplete(readLine(line, mouse))).toBe(true);
    expect(isComplete(readLine({ ...line, cost: '0' }, mouse))).toBe(true);
    for (const wrong of [{ quantity: '' }, { quantity: '0' }, { cost: '' }, { price: '.' }]) {
      expect(isComplete(readLine({ ...line, ...wrong }, mouse))).toBe(false);
    }
  });

  it('wants one different serial number per piece', () => {
    const read = (serials: string) => readLine({ ...line, product_id: 'phone', quantity: '2', serials }, phone);
    expect(read(' A1 \r\n\nA2\n')).toMatchObject({ serials: ['A1', 'A2'], missingSerials: 0, repeatedSerial: null });
    expect(isComplete(read('A1\nA2'))).toBe(true);
    expect(read('A1').missingSerials).toBe(1);
    expect(read('A1\nA2\nA3').missingSerials).toBe(-1);
    expect(read('A1\nA1').repeatedSerial).toBe('A1');
    expect(isComplete(read('A1\nA1'))).toBe(false);
  });

  it('sends serial numbers only for products that have them', () => {
    const items = deliveryItems([
      { product: mouse, reading: readLine(line, mouse) },
      { product: phone, reading: readLine({ ...line, quantity: '1', serials: 'A1' }, phone) },
    ]);
    expect(items[0]).toEqual({ product_id: 'mouse', quantity: 30, unit_cost: 580, unit_price: 650 });
    expect(items[1].serials).toEqual(['A1']);
  });
});

describe('finding products', () => {
  it('matches a whole barcode or reference', () => {
    expect(findByCode([mouse, phone], ' 6001 ')).toBe(mouse);
    expect(findByCode([mouse, phone], 'tel-001')).toBe(phone);
    expect(findByCode([mouse, phone], '600')).toBeUndefined();
  });

  it('searches without accents', () => {
    expect(searchProducts([mouse, phone], 'telephone')).toEqual([phone]);
    expect(searchProducts([mouse, phone], 'sourisusb')).toEqual([]);
    expect(searchProducts([mouse, phone], 'usb sou')).toEqual([mouse]);
    expect(searchProducts([mouse, phone], ' ')).toEqual([]);
  });
});

describe('the draft', () => {
  beforeEach(() => sessionStorage.clear());

  it('comes back as it was, with the same delivery id', () => {
    const draft = { ...newDraft(), lines: [line], supplier: 's1', paid: false, waiting: '6002' };
    saveDraft(draft);
    expect(loadDraft()).toEqual(draft);
  });

  it('starts empty when there is nothing usable', () => {
    expect(loadDraft().lines).toEqual([]);
    sessionStorage.setItem('crm-restock', '{broken');
    expect(loadDraft().lines).toEqual([]);
  });
});

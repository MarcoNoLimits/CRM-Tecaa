import { describe, expect, it } from 'vitest';
import type { Product } from '../../types/schema';
import { alreadyUsed, copyOf, draftFrom, draftPrices, draftToInput, emptyDraft, NEW, saveError, shownReference } from './draft';

const key: Product = {
  id: 'key',
  name: 'Clé USB 64 Go',
  reference: 'CLE-001',
  category: 'Accessoires',
  barcode: '6130012004518',
  price: 14500,
  cost: 12600,
  stock: 38,
  low_stock: 10,
  brand: null,
  unit: 'Pièce',
  description: null,
  photo: 'data:image/jpeg;base64,AA',
  supplier_id: 's1',
  has_serials: false,
  created_at: '',
  updated_at: '',
};

describe('product draft', () => {
  it('gives a product back unchanged', () => {
    const { id, stock, created_at, updated_at, ...values } = key;
    expect(draftToInput(draftFrom(key), key.supplier_id)).toEqual(values);
  });

  it('copies everything but what makes a product unique', () => {
    expect(copyOf(key)).toMatchObject({ name: 'Clé USB 64 Go', price: '14500', reference: null, barcode: '', photo: null });
  });

  it('adds the tax to the price saved, not to the profit', () => {
    const draft = { ...emptyDraft(), name: 'Clé', cost: '4200', price: '5000', addTax: true, taxRate: '18' };
    expect(draftPrices(draft)).toEqual({ pays: 5900, profit: 800 });
    expect(draftToInput(draft, null).price).toBe(5900);
    expect(draftPrices({ ...draft, addTax: false })).toEqual({ pays: 5000, profit: 800 });
    expect(draftPrices({ ...draft, price: '4000' }).profit).toBe(-200);
    expect(draftPrices({ ...draft, price: '9.99' }, 'EUR').pays).toBe(11.79);
  });

  it('uses the new type typed beside the list', () => {
    expect(draftToInput({ ...emptyDraft(), name: 'Clé', category: NEW, newCategory: ' Réseau ' }, null).category).toBe('Réseau');
  });

  it('shows the reference the shop will make, or the one typed', () => {
    expect(shownReference({ name: 'Clé Wi-Fi', reference: null }, [key])).toBe('CLE-002');
    expect(shownReference({ name: '', reference: null }, [key])).toBe('');
    expect(shownReference({ name: 'Clé', reference: 'NOIR-1' }, [key])).toBe('NOIR-1');
    expect(draftToInput({ ...emptyDraft(), name: 'Clé' }, null).reference).toBeUndefined();
  });

  it('finds a barcode or reference used by another product', () => {
    expect(alreadyUsed([key], undefined, 'barcode', ' 6130012004518 ')).toBe(key);
    expect(alreadyUsed([key], undefined, 'reference', 'cle-001')).toBe(key);
    expect(alreadyUsed([key], 'key', 'reference', 'CLE-001')).toBeUndefined();
    expect(alreadyUsed([{ ...key, barcode: null }], undefined, 'barcode', '')).toBeUndefined();
  });

  it('explains a broken unique index', () => {
    expect(saveError({ code: '23505', message: 'duplicate key value' })).toMatch(/^Two products/);
    expect(saveError(new Error('Product not found'))).toBe('Product not found');
  });
});

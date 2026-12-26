import { describe, expect, it } from 'vitest';
import type { SaleLine } from '../../lib/cart';
import { heldName, putBack, settledPrice } from './sale-edits';

const phone = { price: 68000 };

describe('settledPrice', () => {
  it('keeps a price that was changed, even to zero', () => {
    expect(settledPrice('60000', null, phone)).toBe('60000');
    expect(settledPrice('0', null, phone)).toBe('0');
  });

  it('follows the product again when the field is empty or back to its price', () => {
    expect(settledPrice('', '60000', phone)).toBeNull();
    expect(settledPrice('.', null, phone)).toBeNull();
    expect(settledPrice('68000', '60000', phone)).toBeNull();
    expect(settledPrice('68000.', null, { price: '68000.00' as unknown as number })).toBeNull();
    expect(settledPrice(null, null, phone)).toBeNull();
  });

  it('gives a service its former price back when the field is empty', () => {
    expect(settledPrice('', '10000', null)).toBe('10000');
    expect(settledPrice('12000', '10000', null)).toBe('12000');
  });
});

describe('putBack', () => {
  const line = (key: string) => ({ key }) as SaleLine;
  const [a, b, c] = ['a', 'b', 'c'].map(line);

  it('puts the line back in its place', () => {
    expect(putBack([a, c], b, 1)).toEqual([a, b, c]);
    expect(putBack([], a, 0)).toEqual([a]);
    expect(putBack([a, b], c, 2)).toEqual([a, b, c]);
  });
});

describe('heldName', () => {
  it('says who it is for, else what is in it', () => {
    expect(heldName('Awa', ['Câble'])).toBe('Awa');
    expect(heldName(undefined, ['Câble'])).toBe('Câble');
    expect(heldName(undefined, ['Câble', 'Souris'])).toBe('Câble et 1\u00a0autre');
    expect(heldName(undefined, ['Câble', 'Souris', 'Coque'])).toBe('Câble et 2\u00a0autres');
    expect(heldName(undefined, [])).toBe('Vente');
  });
});

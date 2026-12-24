import { expect, it } from 'vitest';
import { toReorder } from './reorder';

it('lists what to reorder, sold out first', () => {
  const product = (name: string, stock: number, low_stock = 5) => ({ name, stock, low_stock });
  const list = [product('Sucre', 5), product('Riz', 40), product('Lait', 2), product('Piles', 0, 0), product('Ampoule', -1)];
  expect(toReorder(list).map((item) => item.name)).toEqual(['Ampoule', 'Piles', 'Lait', 'Sucre']);
});

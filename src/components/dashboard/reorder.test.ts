import { expect, it } from 'vitest';
import { toReorder } from './reorder';

it('lists what to reorder, sold out first', () => {
  const product = (name: string, stock: number, low_stock = 5) => ({ name, stock, low_stock });
  const list = [product('Souris', 5), product('Clavier', 40), product('Chargeur', 2), product('Câble', 0, 0), product('Batterie', -1)];
  expect(toReorder(list).map((item) => item.name)).toEqual(['Batterie', 'Câble', 'Chargeur', 'Souris']);
});

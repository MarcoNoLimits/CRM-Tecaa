import { describe, expect, it } from 'vitest';
import { productSearch } from './search';

const products = [
  { name: 'Riz 25 kg', reference: 'RIZ-001', barcode: '6130012004518' },
  { name: 'Riz basmati 5 kg', reference: 'RIZ-002', barcode: null },
  { name: 'Thé vert 250 g', reference: 'THE-001', barcode: '6130012009025' },
];
const search = productSearch(products);
const names = (typed: string) => search(typed).map((p) => p.name);

describe('productSearch', () => {
  it('finds by name, without accents or capitals', () => {
    expect(names('THE')).toEqual(['Thé vert 250 g']);
    expect(names('basmati riz')).toEqual(['Riz basmati 5 kg']);
  });

  it('finds by reference and by barcode', () => {
    expect(names('riz-001')).toEqual(['Riz 25 kg']);
    expect(names('9025')).toEqual(['Thé vert 250 g']);
  });

  it('gives everything back for an empty search, and nothing when nothing matches', () => {
    expect(names('  ')).toHaveLength(3);
    expect(names('null')).toEqual([]);
  });
});

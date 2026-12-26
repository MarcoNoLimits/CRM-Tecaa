import { describe, expect, it } from 'vitest';
import { productSearch } from './search';

const products = [
  { name: 'Clé USB 64 Go', reference: 'CLE-001', barcode: '6130012004518' },
  { name: 'Clé USB 32 Go', reference: 'CLE-002', barcode: null },
  { name: 'Écran 27 pouces', reference: 'ECR-001', barcode: '6130012009025' },
];
const search = productSearch(products);
const names = (typed: string) => search(typed).map((p) => p.name);

describe('productSearch', () => {
  it('finds by name, without accents or capitals', () => {
    expect(names('ECRAN')).toEqual(['Écran 27 pouces']);
    expect(names('32 cle')).toEqual(['Clé USB 32 Go']);
  });

  it('finds by reference and by barcode', () => {
    expect(names('cle-001')).toEqual(['Clé USB 64 Go']);
    expect(names('9025')).toEqual(['Écran 27 pouces']);
  });

  it('gives everything back for an empty search, and nothing when nothing matches', () => {
    expect(names('  ')).toHaveLength(3);
    expect(names('null')).toEqual([]);
  });
});

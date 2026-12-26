import { beforeAll, describe, expect, it } from 'vitest';
import type { Product } from '../types/schema';
import { createDemoData } from './demo/data';
import { bestSellers, type FinderOptions, productFinder, typedParts, typesOf, pieceOf } from './find-product';

type Row = Pick<Product, 'id' | 'name' | 'reference' | 'barcode' | 'brand' | 'category' | 'stock'>;
const row = (name: string, values: Partial<Row> = {}): Row => ({
  id: name,
  name,
  reference: `${name.slice(0, 3)}-001`,
  barcode: null,
  brand: null,
  category: null,
  stock: 5,
  ...values,
});
const names = (products: Row[], typed: string, options?: FinderOptions) => productFinder(products, options)(typed).map((p) => p.name);

describe('in the demo shop', () => {
  let find: (typed: string) => string[];
  let products: Product[];
  beforeAll(() => {
    products = createDemoData(new Date(2026, 11, 24, 11).getTime()).products;
    const finder = productFinder(products);
    find = (typed) => finder(typed).map((p) => p.name.replace(/\u00a0/g, ' '));
  });

  it.each([
    // Accents, capitals, order, plural, beginnings
    ['ECRAN 27', 'Écran 27 pouces Full HD'],
    ['64 clé', 'Clé USB 64 Go'],
    ['cles usb 32', 'Clé USB 32 Go'],
    ['sour sans', 'Souris sans fil'],
    ['cable de reseau', 'Câble réseau RJ45 5 m'],
    // Numbers and units
    ['clé 64go', 'Clé USB 64 Go'],
    ['64 GB clé', 'Clé USB 64 Go'],
    ['ssd 1to', 'SSD 1 To NVMe'],
    ['pc 16go 512go', 'PC portable 15,6 pouces, 16/512 Go'],
    ['pc 15.6', 'PC portable 15,6 pouces, 16/512 Go'],
    ['batterie 20000', 'Batterie externe 20 000 mAh'],
    // Written in one word or two
    ['cable usbc', 'Câble USB-C 1 m'],
    ['routeur wifi', 'Routeur 4G Wi-Fi'],
    ['imprimante 3en1', 'Imprimante jet d’encre 3 en 1'],
    // By ear, and typing mistakes
    ['telefone 5g', 'Téléphone 5G 256 Go'],
    ['chargur', 'Chargeur USB-C 25 W'],
    ['chargeurr', 'Chargeur USB-C 25 W'],
    ['hcargeur', 'Chargeur USB-C 25 W'],
    ['suoris', 'Souris USB'],
    ['imprimente laser', 'Imprimante laser noir et blanc'],
    ['tablete 7', 'Tablette 7 pouces 32 Go'],
    // Other words
    ['flash 32', 'Clé USB 32 Go'],
    ['moniteur 22', 'Écran 22 pouces Full HD'],
    ['télé 22', 'Écran 22 pouces Full HD'],
    ['modem', 'Routeur 4G Wi-Fi'],
    ['power bank', 'Batterie externe 20 000 mAh'],
    ['pochette', 'Coque de téléphone'],
    ['verre trempé', 'Protection d’écran en verre'],
    ['pc fixe', 'PC de bureau, 8/256 Go'],
  ])('finds "%s"', (typed, expected) => {
    expect(find(typed)[0]).toBe(expected);
  });

  it('puts laptops first, then what is for laptops', () => {
    for (const typed of ['laptop', 'ordinateur portable', 'pc portable']) {
      const found = find(typed);
      expect(found.slice(0, 3).sort()).toEqual(['PC portable 14 pouces, 8/256 Go', 'PC portable 15,6 pouces, 16/512 Go', 'Portable reconditionné 8/256 Go']);
      expect(found).toContain('Chargeur PC portable 65 W');
    }
  });

  it('finds phones and laptops for "portable"', () => {
    expect(find('portable')).toEqual(expect.arrayContaining(['Téléphone 4G 64 Go', 'Portable reconditionné 8/256 Go']));
  });

  it('never loses a product while its name is typed', () => {
    for (const product of products) {
      const name = product.name.replace(/\u00a0/g, ' ');
      for (let end = 1; end <= name.length; end++) expect(find(name.slice(0, end)), name.slice(0, end)).toContain(name);
    }
  });

  it('finds nothing for a service', () => {
    expect(find('réparation')).toEqual([]);
    expect(find('installation windows')).toEqual([]);
  });

  it('finds by type, after the names', () => {
    expect(find('accessoires')).toHaveLength(products.filter((p) => p.category === 'Accessoires').length);
    expect(find('réseau')[0]).toMatch(/^Câble réseau/);
  });

  it('gives a reference alone', () => {
    for (const product of products) expect(find(product.reference)).toEqual([product.name.replace(/\u00a0/g, ' ')]);
  });
});

describe('codes', () => {
  const products = [
    row('Clé USB 64 Go', { reference: 'CLE-001', barcode: '6130012004518' }),
    row('Clé USB 32 Go', { reference: 'CLE-002' }),
    row('Téléphone 4G', { id: 'phone' }),
    row('Samsung A15', { brand: 'Galaxy', category: 'Téléphones' }),
  ];
  const numbers = new Map([['phone', ['TEL-26-0012', '356789012345678']]]);

  it('finds a whole code alone, and a part of it', () => {
    expect(names(products, 'cle-001')).toEqual(['Clé USB 64 Go']);
    expect(names(products, 'CLE 001')).toEqual(['Clé USB 64 Go']);
    expect(names(products, '6130012004518')).toEqual(['Clé USB 64 Go']);
    expect(names(products, '4518')).toEqual(['Clé USB 64 Go']);
    expect(names(products, 'cle-00')).toHaveLength(2);
    expect(names(products, '9999999999999')).toEqual([]);
  });

  it('finds a serial number in stock', () => {
    expect(names(products, 'tel-26-0012', { numbers })).toEqual(['Téléphone 4G']);
    expect(names(products, '345678', { numbers })).toEqual(['Téléphone 4G']);
    expect(names(products, '345678')).toEqual([]);
  });

  it('finds by brand and by the other words of a type', () => {
    expect(names(products, 'galaxy')).toEqual(['Samsung A15']);
    expect(names(products, 'smartphone samsung')).toEqual(['Samsung A15']);
  });
});

describe('order', () => {
  const products = [
    row('Support pour câble'),
    row('Câble HDMI', { stock: 0 }),
    row('Câble USB-C', { id: 'usbc' }),
    row('Câble RJ45', { id: 'rj45' }),
  ];
  const sold = new Map([['usbc', 3], ['rj45', 9]]);

  it('starts with what was typed, then in stock, then sells the most', () => {
    expect(names(products, 'cable', { sold })).toEqual(['Câble RJ45', 'Câble USB-C', 'Câble HDMI', 'Support pour câble']);
  });

  it('gives everything for an empty search, best sellers first and sold out last', () => {
    expect(names(products, ' ', { sold })).toEqual(['Câble RJ45', 'Câble USB-C', 'Support pour câble', 'Câble HDMI']);
  });
});

it('only accepts mistakes when nothing else is found', () => {
  const products = [row('Casque'), row('Casquette')];
  expect(names(products, 'casquet')).toEqual(['Casquette']);
  expect(names(products, 'casqe')).toContain('Casque');
  expect(names(products, 'cas9')).toEqual([]);
});

it('stays fast with 5000 products', () => {
  const kinds = ['Câble USB-C', 'Chargeur', 'Téléphone Samsung', 'PC portable HP', 'Écran'];
  const products = Array.from({ length: 5000 }, (_, i) => row(`${kinds[i % 5]} ${i}`, { id: String(i), reference: `REF-${i}`, barcode: String(6130012000000 + i) }));
  const find = productFinder(products);
  const start = performance.now();
  for (const typed of ['c', 'cable usb', 'telefone samsung 12', 'chargur', 'rien du tout', '0012']) find(typed);
  // About 10 ms each here; a slow machine must not fail the test.
  expect((performance.now() - start) / 6).toBeLessThan(150);
});

it('marks the letters typed', () => {
  const bold = (name: string, typed: string) =>
    typedParts(name, typed)
      .map((part) => (part.typed ? `[${part.text}]` : part.text))
      .join('');
  expect(bold('Clé USB 64 Go', 'cle 64go')).toBe('[Clé] USB [64 Go]');
  expect(bold('Câble USB-C 1 m', 'usbc')).toBe('Câble [USB-C] 1 m');
  expect(bold('Téléphone 4G', 'telef')).toBe('[Téléph]one 4G');
  expect(bold('Souris USB', 'souris')).toBe('[Souris] USB');
  expect(bold('Écran', '')).toBe('Écran');
  expect(bold('Écran', 'moniteur')).toBe('Écran');
});

it('lists the types and the best sellers', () => {
  const products = [row('A', { category: 'Réseau' }), row('B', { category: 'Accessoires', stock: 0 }), row('C', { category: 'Réseau' }), row('D')];
  expect(typesOf(products)).toEqual(['Accessoires', 'Réseau']);
  expect(bestSellers(products, new Map([['C', 2], ['B', 9]])).map((p) => p.name)).toEqual(['C', 'A', 'D']);
  expect(bestSellers(products, new Map(), 1)).toHaveLength(1);
});

describe('the piece meant by a serial number', () => {
  const numbers = new Map([
    ['phone', ['TEL-26-0036', 'TEL-26-0037']],
    ['laptop', ['PCR-26-0011', '356789012345678']],
  ]);

  it('reads a whole number, whatever its case and dashes', () => {
    expect(pieceOf(numbers, 'tel260037')).toEqual({ productId: 'phone', serial: 'TEL-26-0037' });
  });
  it('takes the end of a number when one piece only has it', () => {
    expect(pieceOf(numbers, '0011')).toEqual({ productId: 'laptop', serial: 'PCR-26-0011' });
    expect(pieceOf(numbers, 'TEL-26')).toBeUndefined();
  });
  it('never guesses from a part of a scanned number', () => {
    expect(pieceOf(numbers, '35678901')).toBeUndefined();
  });
});

describe('what sellers type', () => {
  const { products } = createDemoData(new Date(2026, 11, 24, 11).getTime());
  const find = productFinder(products);
  const clean = (list: Product[]) => list.map((p) => p.name.replace(/\u00a0/g, ' '));

  it.each([
    ['2 puces', /2 SIM/],
    ['rame', /^Papier/],
    ['type c', /USB-C/],
    ['vitre', /^Protection/],
    ['mouse', /^Souris/],
    ['ondulaire', /^Onduleur/],
    ['printer', /^Imprimante/],
  ])('%s', (typed, first) => {
    expect(clean(find(typed))[0]).toMatch(first);
  });
  it('offers what comes close, apart from what was really found', () => {
    expect(find('cable iphone')).toEqual([]);
    expect(clean(find.near('cable iphone'))[0]).toMatch(/^Câble/);
    expect(clean(find.near('chargeur telephone'))[0]).toMatch(/^Chargeur/);
    expect(clean(find.near('grand telephone'))[0]).toMatch(/^Téléphone/);
    expect(find.near('zzzz')).toEqual([]);
  });
  it('reads a few figures as the end of a serial number, not as part of a barcode', () => {
    expect(names([row('SSD', { barcode: '6001003100000' })], '0031')).toEqual([]);
    expect(names([row('SSD', { barcode: '6001003100000' })], '600100')).toEqual(['SSD']);
  });
});

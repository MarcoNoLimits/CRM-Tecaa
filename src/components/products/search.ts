import type { Product } from '../../types/schema';

/** Lower case and without accents, so "the" finds "Thé". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** A search over names, references and barcodes. Built once per list, so typing stays fast with thousands of products. */
export function productSearch<T extends Pick<Product, 'name' | 'reference' | 'barcode'>>(products: T[]) {
  const index = products.map((product) => plain(`${product.name} ${product.reference} ${product.barcode ?? ''}`));
  return (typed: string): T[] => {
    const words = plain(typed).split(/\s+/).filter(Boolean);
    return words.length ? products.filter((_, i) => words.every((word) => index[i].includes(word))) : products;
  };
}

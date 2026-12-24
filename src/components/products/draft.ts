import { errorKey } from '../../lib/error-text';
import { nextReference, roundMoney } from '../../lib/pricing';
import type { Product, ProductInput } from '../../types/schema';

/** What is typed in the product form. Amounts are digits as typed; a list set to NEW uses the name typed beside it. */
export interface ProductDraft {
  name: string;
  /** null: the shop makes one from the name. */
  reference: string | null;
  barcode: string;
  category: string;
  newCategory: string;
  photo: string | null;
  cost: string;
  price: string;
  /** The box that adds TVA to the price typed. Only a calculator: the price saved is what the customer pays. */
  addTax: boolean;
  taxRate: string;
  quantity: string;
  lowStock: string;
  supplier: string;
  newSupplier: string;
  brand: string;
  unit: string;
  description: string;
  hasSerials: boolean;
}

/** The last choice of a list: "Ajouter un type", "Ajouter un fournisseur". */
export const NEW = '+new';

export const emptyDraft = (barcode = ''): ProductDraft => ({
  name: '',
  reference: null,
  barcode,
  category: '',
  newCategory: '',
  photo: null,
  cost: '',
  price: '',
  addTax: false,
  taxRate: '',
  quantity: '',
  lowStock: '5',
  supplier: '',
  newSupplier: '',
  brand: '',
  unit: '',
  description: '',
  hasSerials: false,
});

export const draftFrom = (product: Product): ProductDraft => ({
  ...emptyDraft(product.barcode ?? ''),
  name: product.name,
  reference: product.reference,
  category: product.category ?? '',
  photo: product.photo,
  cost: Number(product.cost) ? String(Number(product.cost)) : '',
  price: String(Number(product.price)),
  lowStock: String(Number(product.low_stock)),
  supplier: product.supplier_id ?? '',
  brand: product.brand ?? '',
  unit: product.unit ?? '',
  description: product.description ?? '',
  hasSerials: product.has_serials,
});

/** A similar product: everything but what makes this one unique. */
export const copyOf = (product: Product): ProductDraft => ({
  ...draftFrom(product),
  reference: null,
  barcode: '',
  photo: null,
});

/** What the customer pays, and what is left for the shop on each piece. */
export function draftPrices(draft: Pick<ProductDraft, 'price' | 'cost' | 'addTax' | 'taxRate'>, currency?: string) {
  const typed = Number(draft.price || 0);
  const tax = draft.addTax ? roundMoney((typed * Number(draft.taxRate || 0)) / 100, currency) : 0;
  return { pays: roundMoney(typed + tax, currency), profit: roundMoney(typed - Number(draft.cost || 0), currency) };
}

type Known = Pick<Product, 'id' | 'name' | 'reference' | 'barcode'>;

/** The product, other than this one, that already has this barcode or reference. */
export function alreadyUsed(products: Known[], ownId: string | undefined, field: 'barcode' | 'reference', value: string | null) {
  const wanted = value?.trim().toUpperCase();
  return wanted ? products.find((p) => p.id !== ownId && p[field]?.toUpperCase() === wanted) : undefined;
}

/** The reference to show: the one typed, or the one the shop will make. */
export function shownReference(draft: Pick<ProductDraft, 'name' | 'reference'>, products: Known[]) {
  if (draft.reference !== null) return draft.reference;
  return draft.name.trim() ? nextReference(draft.name, products.map((p) => p.reference)) : '';
}

export function draftToInput(draft: ProductDraft, supplierId: string | null, currency?: string): ProductInput {
  const text = (value: string) => value.trim() || null;
  return {
    name: draft.name.trim(),
    // Left out, the database makes the reference, so two people adding products at once never clash.
    reference: text(draft.reference ?? '')?.toUpperCase(),
    barcode: text(draft.barcode),
    category: text(draft.category === NEW ? draft.newCategory : draft.category),
    photo: draft.photo,
    cost: Number(draft.cost || 0),
    price: draftPrices(draft, currency).pays,
    low_stock: Number(draft.lowStock || 0),
    supplier_id: supplierId,
    brand: text(draft.brand),
    unit: text(draft.unit),
    description: text(draft.description),
    has_serials: draft.hasSerials,
  };
}

/** An English text for t(). Postgres answers a broken unique index with a code, not a sentence. */
export const saveError = (error: unknown) =>
  (error as { code?: string }).code === '23505' ? 'Two products have the same reference or barcode' : errorKey(error);

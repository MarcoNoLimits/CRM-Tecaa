import { useState } from 'react';
import { Link } from 'react-router-dom';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { findByCode, searchProducts } from '../../lib/restock';
import type { Product } from '../../types/schema';
import { Field, Input } from '../ui';

interface ProductSearchProps {
  products: Product[];
  error?: string | false;
  onPick: (product: Product) => void;
  /** Enter on something that looks like a barcode, as a USB scanner does. */
  onCode: (code: string) => void;
}

export function ProductSearch({ products, error, onPick, onCode }: ProductSearchProps) {
  const [typed, setTyped] = useState('');
  const found = searchProducts(products, typed);

  const enter = () => {
    const code = typed.trim();
    if (!code) return;
    const isBarcode = /^\d{8,14}$/.test(code);
    if (isBarcode || findByCode(products, code)) onCode(code);
    else if (found.length === 1) onPick(found[0]);
    else return;
    setTyped('');
  };

  return (
    <div className="flex flex-col">
      <Field label={t('Add a product')} error={error}>
        <Input
          type="search"
          autoComplete="off"
          placeholder={t('Name, reference or barcode')}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') enter();
            if (e.key === 'Escape') setTyped('');
          }}
        />
      </Field>
      {typed.trim() && (
        <div className="border border-t-0">
          {found.length > 0 ? (
            <ul aria-label={t('Products')} className="divide-y">
              {found.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(product);
                      setTyped('');
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-4 px-3 py-2 text-left hover:bg-bg-hover"
                  >
                    <span className="min-w-0 break-words">{product.name}</span>
                    <span className="type-small shrink-0 text-text-tertiary">{t('{count} in stock', { count: quantity(Number(product.stock)) })}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex flex-wrap items-center gap-x-4 px-3 text-text-tertiary">
              <span className="py-2">{t('No product matches.')}</span>
              <Link to="/products/new" className="link py-[10px]">
                {t('Create a new product')}
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

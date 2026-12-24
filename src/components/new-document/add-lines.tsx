import { useState } from 'react';
import { Plus, ScanBarcode } from 'lucide-react';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { findProducts, productByCode } from '../../lib/new-document';
import type { Product } from '../../types/schema';
import { Scanner } from '../shop/scanner';
import { Button, Field, Message } from '../ui';
import { Combobox } from './combobox';

interface AddLinesProps {
  products: Product[];
  /** Nothing to put on the document yet: the panel says so, and this field turns red. */
  missing: boolean;
  onProduct: (product: Product) => void;
  /** A service, or anything that is not in the product list. */
  onFree: () => void;
}

export function AddLines({ products, missing, onProduct, onFree }: AddLinesProps) {
  const [query, setQuery] = useState('');
  const [scanning, setScanning] = useState(false);
  const [unknown, setUnknown] = useState<string | null>(null);

  const add = (product: Product) => {
    setQuery('');
    setUnknown(null);
    onProduct(product);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex w-full flex-wrap items-end gap-3">
        <Field label={t('Add a product')} className="flex-[1_1_240px]">
          <Combobox
            aria-invalid={missing || undefined}
            placeholder={t('Name, reference or barcode')}
            query={query}
            onQuery={(typed) => {
              setQuery(typed);
              setUnknown(null);
            }}
            empty={t('No product matches.')}
            options={findProducts(products, query)
              .slice(0, 50)
              .map((product) => ({
                key: product.id,
                content: (
                  <span className="flex w-full flex-wrap items-baseline justify-between gap-x-4">
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{product.name}</span>{' '}
                      <span className="type-mono text-text-tertiary">{product.reference}</span>
                    </span>
                    <span className="type-small text-text-tertiary">
                      {money(product.price)}, {Number(product.stock) > 0 ? t('{count} left', { count: quantity(Number(product.stock)) }) : t('Out of stock')}
                    </span>
                  </span>
                ),
                onSelect: () => add(product),
              }))}
          />
        </Field>
        <Button variant="secondary" onClick={() => setScanning(true)}>
          <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
          {t('Scan')}
        </Button>
      </div>
      {unknown && (
        <Message tone="warning" className="w-full">
          {t('No product has the code {code}', { code: unknown })}
        </Message>
      )}
      <Button variant="ghost" className="-ml-3 px-3" onClick={onFree}>
        <Plus size={20} strokeWidth={1.5} aria-hidden />
        {t('Add a service or something else')}
      </Button>
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onCode={(code) => {
            setScanning(false);
            const product = productByCode(products, code);
            if (product) add(product);
            else setUnknown(code);
          }}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { formatNumber } from '../../lib/format';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { stockLevel } from '../shop/status';
import { Button } from '../ui';

const SHOWN = 120;

interface ProductGridProps {
  products: Product[];
  quantityOf: (productId: string) => number;
  onAdd: (product: Product) => void;
}

/** Tap a card to add one to the sale. */
export function ProductGrid({ products, quantityOf, onAdd }: ProductGridProps) {
  const [limit, setLimit] = useState(SHOWN);
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(150px,100%),1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))]">
        {products.slice(0, limit).map((product) => (
          <ProductCard key={product.id} product={product} inSale={quantityOf(product.id)} onAdd={onAdd} />
        ))}
      </div>
      {products.length > limit && (
        <Button variant="secondary" className="self-start" onClick={() => setLimit(limit + SHOWN)}>
          {t('Show more')}
        </Button>
      )}
    </>
  );
}

function ProductCard({ product, inSale, onAdd }: { product: Product; inSale: number; onAdd: (product: Product) => void }) {
  const level = stockLevel(product);
  const note =
    inSale > 0
      ? t('{count} in the sale', { count: quantity(inSale) })
      : level === 'out'
        ? t('Out of stock')
        : t('{count} left', { count: quantity(Number(product.stock)) });
  return (
    <button
      type="button"
      disabled={level === 'out' && inSale === 0}
      onClick={() => onAdd(product)}
      className={cn(
        'flex min-h-32 flex-col justify-between gap-3 border p-4 text-left transition-colors',
        'disabled:cursor-not-allowed disabled:bg-bg-panel disabled:text-text-tertiary',
        inSale > 0 ? 'border-accent bg-accent-soft' : 'bg-bg-surface enabled:hover:border-border-strong',
      )}
    >
      <span className="line-clamp-3 w-full break-words font-semibold">{product.name}</span>
      <span className="flex w-full flex-wrap items-center justify-between gap-x-2">
        <span className="type-mono">{formatNumber(Number(product.price), 2)}</span>
        <span className={cn('type-small', level === 'low' && inSale === 0 && 'text-warning')}>{note}</span>
      </span>
    </button>
  );
}

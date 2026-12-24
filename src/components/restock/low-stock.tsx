import { ChevronDown } from 'lucide-react';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';
import { Button } from '../ui';

/** Above this, one button would bury the screen under empty lines. */
const ADD_ALL_LIMIT = 20;

/** The products running out, folded away until someone wants them. */
export function LowStock({ products, onAdd }: { products: Product[]; onAdd: (products: Product[]) => void }) {
  if (products.length === 0) return null;
  return (
    <details className="group border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-4 py-2 hover:bg-bg-hover [&::-webkit-details-marker]:hidden">
        {t('{count} product running out|{count} products running out', { count: products.length })}
        <ChevronDown size={20} strokeWidth={1.5} className="shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="max-h-80 divide-y overflow-y-auto border-t">
        {products.map((product) => (
          <li key={product.id} className="flex items-center justify-between gap-4 px-4 py-1">
            <span className="min-w-0">
              <span className="block break-words">{product.name}</span>
              <span className="type-small text-text-tertiary">{t('{count} in stock', { count: quantity(Number(product.stock)) })}</span>
            </span>
            <Button variant="ghost" size="sm" aria-label={t('Add {name}', { name: product.name })} onClick={() => onAdd([product])}>
              {t('Add')}
            </Button>
          </li>
        ))}
      </ul>
      {products.length > 1 && products.length <= ADD_ALL_LIMIT && (
        <div className="border-t p-3">
          <Button variant="secondary" size="sm" onClick={() => onAdd(products)}>
            {t('Add them all')}
          </Button>
        </div>
      )}
    </details>
  );
}

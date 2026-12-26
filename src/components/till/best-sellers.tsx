import { subDays } from 'date-fns';
import { useMemo } from 'react';
import { useShopReport } from '../../hooks/use-shop';
import { mostOf } from '../../lib/cart';
import { dayKey } from '../../lib/dates';
import { quantity } from '../../lib/documents';
import { bestSellers } from '../../lib/find-product';
import { amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { Button } from '../ui';

const DAYS = 30;

/** How many of each product were sold in the last 30 days, by id. Also orders what the search finds. */
export function useSold(): Map<string, number> {
  const now = new Date();
  const { data } = useShopReport(dayKey(subDays(now, DAYS - 1)), dayKey(now));
  return useMemo(() => new Map(data?.products.flatMap(({ product_id, quantity: count }) => (product_id ? [[product_id, Number(count)]] : []))), [data]);
}

interface BestSellersProps {
  products: Product[];
  sold: Map<string, number>;
  quantityOf: (productId: string) => number;
  onPick: (product: Product) => void;
  onSeeAll: () => void;
}

/** What is sold the most often, one tap each. */
export function BestSellers({ products, sold, quantityOf, onPick, onSeeAll }: BestSellersProps) {
  const best = useMemo(() => bestSellers(products.filter((product) => mostOf(product) > 0), sold), [products, sold]);
  return (
    <section aria-labelledby="best-sellers" className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-3">
        <h2 id="best-sellers" className="type-small text-text-tertiary">
          {t('Best sellers')}
        </h2>
        <Button variant="ghost" size="sm" className="-mr-3" onClick={onSeeAll}>
          {t('See all products')}
        </Button>
      </div>
      {best.length > 0 && (
        <ul className="-mx-4 flex overflow-x-auto px-4 pb-px [scrollbar-width:none] sm:mx-0 sm:px-0 xl:grid xl:grid-cols-6 xl:overflow-visible xl:pl-px xl:pt-px">
          {best.map((product) => {
            const inSale = quantityOf(product.id);
            return (
              // Boxes overlap by their border, so neighbours share one line.
              <li key={product.id} className="-ml-px flex w-36 shrink-0 first:ml-0 xl:-mt-px xl:w-auto xl:first:-ml-px">
                <button
                  type="button"
                  onClick={() => onPick(product)}
                  className={cn(
                    'relative flex min-h-24 w-full min-w-0 flex-col justify-between gap-1 border px-2.5 py-2 text-left transition-colors focus-visible:z-20 focus-visible:-outline-offset-2',
                    inSale > 0 ? 'z-10 border-accent bg-accent-soft' : 'bg-bg-surface hover:bg-bg-panel',
                  )}
                >
                  <span className="type-small w-full break-words">{product.name}</span>
                  <span className="flex w-full flex-wrap justify-between gap-x-2">
                    <span className="type-mono text-text-tertiary">{amount(product.price)}</span>
                    {inSale > 0 && (
                      <span className="type-small font-semibold text-accent">
                        <span aria-hidden>× {quantity(inSale)}</span>
                        <span className="sr-only">{t('{count} in the sale', { count: quantity(inSale) })}</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

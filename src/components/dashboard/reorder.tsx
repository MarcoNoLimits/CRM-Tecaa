import { Link } from 'react-router-dom';
import { useProducts } from '../../hooks/use-shop';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';
import { StockTag, stockLevel } from '../shop/status';
import { Section, Skeleton, Tag } from '../ui';
import { LoadError } from './load-error';

const SHOWN = 5;

/** Products at or under their warning level, the emptiest first. */
export const toReorder = <T extends Pick<Product, 'name' | 'stock' | 'low_stock'>>(products: T[]): T[] =>
  products
    .filter((product) => stockLevel(product) !== 'ok')
    .sort((a, b) => Math.max(0, a.stock) - Math.max(0, b.stock) || a.name.localeCompare(b.name));

export function Reorder({ className }: { className?: string }) {
  const { data, isError, refetch } = useProducts();
  const products = toReorder(data ?? []);
  return (
    <Section title={t('To reorder')} className={className}>
      {isError && <LoadError onRetry={refetch}>{t("Couldn't load the products. Check your connection.")}</LoadError>}
      {!data && !isError && <Skeleton className="h-36" />}
      {data && products.length === 0 && (
        <p className="text-text-tertiary">
          {data.length ? t('Nothing to reorder.') : t('Add your first product to start selling.')}
        </p>
      )}
      {products.length > 0 && (
        <ul>
          {products.slice(0, SHOWN).map((product) => (
            <li key={product.id} className="border-t">
              <Link
                to={`/restock?product=${product.id}`}
                className="flex min-h-12 items-center justify-between gap-4 py-3 text-text-primary hover:underline"
              >
                <span className="min-w-0 break-words font-semibold">{product.name}</span>
                {stockLevel(product) === 'out' ? (
                  <StockTag product={product} />
                ) : (
                  <Tag tone="amber">{t('{quantity} left', { quantity: quantity(Number(product.stock)) })}</Tag>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {products.length > SHOWN && (
        <Link to="/products" className="link -my-2.5 self-start py-2.5">
          {t('See the products')}
        </Link>
      )}
    </Section>
  );
}

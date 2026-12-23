import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, ScanLine, Search } from 'lucide-react';
import { ProductDrawer } from '../../components/shop/product-drawer';
import { Scanner } from '../../components/shop/scanner';
import { Button, Skeleton } from '../../components/ui';
import { useProducts } from '../../hooks/use-shop';
import { formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';

export default function ProductsPage() {
  const { data: products, isLoading, isError } = useProducts();
  const [params, setParams] = useSearchParams();
  const lowOnly = params.get('show') === 'low';
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<string>();

  const open = (id: string | 'new') => {
    setScanned(undefined);
    setEditing(id);
  };

  // A known code opens that product to update its stock; a new one starts a product.
  const openCode = (code: string) => {
    setScanning(false);
    setScanned(code);
    setEditing(products?.find((p) => p.barcode === code)?.id ?? 'new');
  };

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (products ?? []).filter(
      (p) =>
        (!lowOnly || p.stock <= p.low_stock) &&
        (!words || p.name.toLowerCase().includes(words) || p.barcode?.includes(words) || p.category?.toLowerCase().includes(words)),
    );
  }, [products, search, lowOnly]);

  const stockValue = (products ?? []).reduce((sum, p) => sum + Math.max(0, p.stock) * p.cost, 0);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-[590] text-text-primary">{t('Products')}</h1>
          {products && (
            <p className="text-sm text-text-tertiary mt-0.5">
              {t('{count} product, {value} of stock|{count} products, {value} of stock', {
                count: products.length,
                value: money(stockValue),
              })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => open('new')}>
            <Plus size={16} className="mr-1.5" />
            {t('New product')}
          </Button>
          <Button size="sm" onClick={() => setScanning(true)}>
            <ScanLine size={16} className="mr-1.5" />
            {t('Scan products')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-52 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search products…')}
            aria-label={t('Search products…')}
            className="w-full bg-bg-surface border border-border-default rounded-radius-md pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-quaternary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <button
          type="button"
          aria-pressed={lowOnly}
          onClick={() => setParams(lowOnly ? {} : { show: 'low' })}
          className={cn(
            'px-3.5 py-2 rounded-radius-full text-sm font-[510] transition-colors',
            lowOnly ? 'bg-accent text-text-primary' : 'bg-bg-surface text-text-secondary hover:bg-bg-surface-2',
          )}
        >
          {t('Low stock')}
        </button>
      </div>

      {isError ? (
        <p className="py-12 text-center text-sm text-error">{t("Couldn't load the products. Check your connection.")}</p>
      ) : isLoading ? (
        <Skeleton className="h-64 rounded-radius-lg" />
      ) : shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-text-tertiary">
          {products?.length ? t('No product matches.') : t('Add your first product to start selling.')}
        </p>
      ) : (
        <ul className="bg-bg-panel border border-border-default rounded-radius-lg divide-y divide-border-subtle overflow-hidden">
          {shown.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => open(product.id)}
                className="w-full flex items-center gap-3 sm:gap-4 px-4 py-3 text-left hover:bg-bg-hover transition-colors"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-[510] text-text-primary sm:truncate">{product.name}</span>
                  <span className="block text-xs text-text-tertiary truncate">{product.category}</span>
                </span>
                <StockLevel product={product} />
                <span className="sm:w-28 text-right text-sm text-text-primary tabular-nums shrink-0">{money(product.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ProductDrawer
        open={editing !== null}
        product={products?.find((p) => p.id === editing) ?? null}
        barcode={scanned}
        onClose={() => setEditing(null)}
        onSaved={
          scanned
            ? () => {
                setEditing(null);
                setScanning(true);
              }
            : undefined
        }
      />
      {scanning && <Scanner onCode={openCode} onClose={() => setScanning(false)} />}
    </div>
  );
}

function StockLevel({ product }: { product: Product }) {
  return (
    <span
      className={cn(
        'text-xs sm:text-sm tabular-nums shrink-0',
        product.stock <= 0 ? 'text-error' : product.stock <= product.low_stock ? 'text-warning' : 'text-text-secondary',
      )}
    >
      {product.stock <= 0 ? t('Out of stock') : t('{count} in stock', { count: formatNumber(product.stock, 3) })}
    </span>
  );
}

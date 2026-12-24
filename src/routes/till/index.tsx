import { ScanBarcode } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { productSearch } from '../../components/products/search';
import { somethingIsOpen } from '../../components/layout/shortcuts';
import { Scanner } from '../../components/shop/scanner';
import { Notice, type SaleNotice } from '../../components/till/notice';
import { PhoneScan } from '../../components/till/phone-scan';
import { ProductGrid } from '../../components/till/product-grid';
import { SaleDone } from '../../components/till/sale-done';
import { SalePanel } from '../../components/till/sale-panel';
import { useSaleStore } from '../../components/till/sale-store';
import { useSale } from '../../components/till/use-sale';
import { Button, EmptyState, Field, Input, Message, NativeSelect, Page, PageHeader, Skeleton } from '../../components/ui';
import { useProducts } from '../../hooks/use-shop';
import { mostOf, quantityIn, setQuantity } from '../../lib/cart';
import { quantity } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { focusIfLost } from '../../lib/keep-focus';
import { cn } from '../../lib/utils';
import type { DocumentWithDetails, Product } from '../../types/schema';

const NO_PRODUCTS: Product[] = [];
/** Below this the panel drops under the products and the scanner fills the screen (Tailwind's lg). */
const isWide = () => window.matchMedia('(min-width: 1024px)').matches;

export default function TillPage() {
  const navigate = useNavigate();
  const { data: products = NO_PRODUCTS, isLoading, isError, refetch } = useProducts();
  const current = useSale(products);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [scanning, setScanning] = useState<'computer' | 'phone' | null>(null);
  const [notice, setNotice] = useState<SaleNotice | null>(null);
  const [done, setDone] = useState<{ doc: DocumentWithDetails; change: number } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [panelSeen, setPanelSeen] = useState(false);

  // The phone's "See the sale" bar goes away once the sale and its own green button are there.
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setPanelSeen(entry.isIntersecting));
    seen.observe(panel.current!);
    return () => seen.disconnect();
  }, []);

  const categories = useMemo(() => [...new Set(products.flatMap((p) => p.category ?? []))].sort((a, b) => a.localeCompare(b)), [products]);
  const find = useMemo(() => productSearch(products), [products]);
  const inCategory = (found: Product[]) => (category ? found.filter((p) => p.category === category) : found);
  const typed = useDeferredValue(search);
  const shown = inCategory(find(typed));

  /** Returns the quantity kept in the sale. */
  const setCount = (product: Product, wanted: number): number => {
    // Read from the store: two scans can come before the screen is drawn again.
    const before = useSaleStore.getState().sale.lines;
    if (current.saving) return quantityIn(before, product.id);
    const lines = setQuantity(before, product, wanted);
    const kept = quantityIn(lines, product.id);
    current.change({ lines });
    if (wanted <= kept) {
      setNotice(wanted > quantityIn(before, product.id) ? { tone: 'success', text: t('{name} added', { name: product.name }) } : null);
    } else {
      setNotice({
        tone: 'warning',
        text:
          mostOf(product) > 0
            ? t('Only {count} left: {name}', { count: quantity(mostOf(product)), name: product.name })
            : t('{name} is out of stock.', { name: product.name }),
        link: { to: `/products/${product.id}`, label: t('Correct the stock') },
      });
    }
    return kept;
  };
  const add = (product: Product) => {
    setDone(null);
    setCount(product, quantityIn(useSaleStore.getState().sale.lines, product.id) + 1);
  };

  /** Adds the product with this barcode or reference, or offers to create it. */
  const readCode = (code: string): boolean => {
    const match = products.find((p) => p.barcode === code) ?? products.find((p) => p.reference?.toLowerCase() === code.toLowerCase());
    if (match) add(match);
    else {
      setNotice({
        tone: 'warning',
        text: t('No product has the code {code}', { code }),
        link: { to: `/products/new?barcode=${encodeURIComponent(code)}`, label: t('Add a product') },
      });
    }
    return Boolean(match);
  };

  // USB barcode readers type the code, then press Enter.
  const enter = (text: string) => {
    const code = text.trim();
    if (!code || isLoading) return;
    const found = inCategory(find(code));
    const isCode = /^\d{6,}$/.test(code) || products.some((p) => p.barcode === code || p.reference?.toLowerCase() === code.toLowerCase());
    if (isCode) readCode(code);
    else if (found.length === 1) add(found[0]);
    else return;
    setSearch('');
  };

  // A code read while a button has the focus goes to the search field; otherwise its Enter would press that button.
  // Letters too: references have some.
  useEffect(() => {
    if (scanning) return;
    const toField = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (!/^[\p{L}\d]$/u.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.closest('input, textarea, select, [contenteditable], [role="dialog"]') || somethingIsOpen()) return;
      field.current?.focus();
      field.current?.select();
    };
    window.addEventListener('keydown', toField, true);
    return () => window.removeEventListener('keydown', toField, true);
  }, [scanning]);

  // After "New sale", "Empty the sale" or the last line: ready for the next product.
  const nothing = !done && current.lines.length === 0;
  useEffect(() => {
    if (nothing && isWide()) focusIfLost(field.current);
  }, [nothing]);

  const charge = async () => {
    if (current.lines.length === 0) {
      setNotice({ tone: 'warning', text: t('Add at least one product to the sale.') });
      if (!scanning) field.current?.focus();
      return;
    }
    const sold = await current.charge();
    setScanning(null);
    if (!sold) {
      // Once the red field is on screen, and the phone's scanner has given the focus back.
      setTimeout(() => panel.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 100);
      return;
    }
    setNotice(null);
    setSearch('');
    setDone(sold);
    if (!isWide()) document.getElementById('content')?.scrollTo(0, 0);
  };

  return (
    <Page>
      {/* The title below is hidden on a phone once the sale is done. */}
      {done && <h1 className="sr-only lg:hidden">{t('New sale')}</h1>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
        <div className={cn('flex min-w-0 flex-col gap-6', done && 'hidden lg:flex')}>
          <PageHeader title={t('New sale')} />
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('Find a product')} className="flex-[1_1_180px] sm:flex-[1_1_320px]">
              <Input
                ref={field}
                type="search"
                autoFocus={isWide()}
                autoComplete="off"
                enterKeyHint="done"
                placeholder={t('Product name')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) enter(e.currentTarget.value);
                }}
              />
            </Field>
            <Button variant="secondary" disabled={isLoading || isError} onClick={() => setScanning(isWide() ? 'computer' : 'phone')}>
              <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
              {t('Scan')}
            </Button>
            {categories.length > 1 && (
              <NativeSelect
                aria-label={t('Type')}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="sm:w-64"
              >
                <option value="">{t('All types')}</option>
                {categories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </NativeSelect>
            )}
          </div>
          {notice?.tone === 'warning' && !scanning && <Notice notice={notice} />}
          <p role="status" className="sr-only">
            {notice?.tone === 'success' && !scanning && notice.text}
          </p>

          {isLoading ? (
            <Skeletons />
          ) : isError ? (
            <div className="flex flex-col items-start gap-3">
              <Message tone="error">{t("Couldn't load the products. Check your connection.")}</Message>
              <Button variant="secondary" onClick={() => refetch()}>
                {t('Try again')}
              </Button>
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title={t('Add your first product to start selling.')}
              action={{ label: t('Add a product'), onClick: () => navigate('/products/new') }}
            />
          ) : shown.length === 0 ? (
            <EmptyState title={t('No product matches.')} description={t('Check the spelling, or add it in Products.')} />
          ) : (
            <ProductGrid key={`${typed}|${category}`} products={shown} quantityOf={(id) => quantityIn(current.sale.lines, id)} onAdd={add} />
          )}

          {current.lines.length > 0 && !panelSeen && (
            // Takes no room of its own, so nothing moves when it goes away.
            <div className="sticky bottom-0 -mx-4 -mt-6 h-0 sm:-mx-10 lg:hidden">
              <div className="absolute inset-x-0 bottom-0 border-t bg-bg-surface px-4 py-3 sm:px-10">
                <Button size="lg" className="w-full justify-between" onClick={() => {
                  panel.current?.scrollIntoView({ block: 'start' });
                  panel.current?.focus({ preventScroll: true });
                }}>
                  <span>{t('See the sale')}</span>
                  <span>{money(current.price.total)}</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside
          ref={panel}
          tabIndex={-1}
          aria-label={t('Current sale')}
          className={cn(
            'flex min-w-0 flex-col self-start outline-none lg:sticky lg:top-4 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:border',
            done ? 'gap-6 lg:p-6' : 'border p-4 sm:p-6 lg:p-0',
          )}
        >
          {done ? (
            <SaleDone key={done.doc.id} sale={done.doc} change={done.change} onNext={() => setDone(null)} />
          ) : (
            <SalePanel current={current} onQuantity={setCount} onCharge={charge} />
          )}
        </aside>
      </div>

      {scanning === 'computer' && (
        <Scanner
          continuous
          message={notice?.tone === 'warning' && <Notice notice={notice} className="-mx-5 -my-3 px-5" />}
          onCode={(code) => readCode(code) && setScanning(null)}
          onClose={() => setScanning(null)}
        />
      )}
      {scanning === 'phone' && (
        <Scanner continuous onCode={readCode} onClose={() => setScanning(null)}>
          <PhoneScan notice={notice && <Notice notice={notice} className="shrink-0 px-5" />} current={current} onCharge={charge} />
        </Scanner>
      )}
    </Page>
  );
}

const Skeletons = () => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
    <p role="status" className="sr-only">
      {t('Loading…')}
    </p>
    {Array.from({ length: 9 }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: these boxes never change
      <Skeleton key={i} className="h-32" />
    ))}
  </div>
);

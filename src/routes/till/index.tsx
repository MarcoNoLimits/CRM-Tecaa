import { ScanBarcode } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { somethingIsOpen } from '../../components/layout/shortcuts';
import { Scanner } from '../../components/shop/scanner';
import { AllProducts } from '../../components/till/all-products';
import { BestSellers, useSold } from '../../components/till/best-sellers';
import { FreeLine } from '../../components/till/free-line';
import { HeldSales } from '../../components/till/held-sales';
import { Notice, type SaleNotice } from '../../components/till/notice';
import { PhoneScan } from '../../components/till/phone-scan';
import { ProductSearch } from '../../components/till/product-search';
import { SaleDone } from '../../components/till/sale-done';
import { SalePanel } from '../../components/till/sale-panel';
import { useSaleStore } from '../../components/till/sale-store';
import { SaleTable } from '../../components/till/sale-table';
import { type SoldSale, useSale } from '../../components/till/use-sale';
import { Button, DrawerContent, DrawerHeader, DrawerRoot, DrawerTitle, EmptyState, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useWide } from '../../hooks/use-phone';
import { findSerial, useProducts, useSerialsInStock } from '../../hooks/use-shop';
import { addFree, addSerial, mostOf, quantityIn, setQuantity } from '../../lib/cart';
import { quantity } from '../../lib/documents';
import { pieceOf, productFinder } from '../../lib/find-product';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { focusIfLost } from '../../lib/keep-focus';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';

const NO_PRODUCTS: Product[] = [];
/** How long the line just added stays green. */
const HIGHLIGHT = 1500;
const DOUBLE_CLICK = 500;

export default function TillPage() {
  const navigate = useNavigate();
  const wide = useWide();
  const { data: products = NO_PRODUCTS, isLoading, isError, refetch } = useProducts();
  const current = useSale(products);
  const [scanning, setScanning] = useState<'computer' | 'phone' | null>(null);
  const [notice, setNotice] = useState<SaleNotice | null>(null);
  const [done, setDone] = useState<SoldSale | null>(null);
  // The second click of a double click on "Charge" must not press a button of the receipt, which takes its place.
  const [justDone, setJustDone] = useState(false);
  useEffect(() => {
    if (!justDone) return;
    const timer = setTimeout(() => setJustDone(false), DOUBLE_CLICK);
    return () => clearTimeout(timer);
  }, [justDone]);
  const [seeAll, setSeeAll] = useState(false);
  /** The payment, which a phone shows over the sale. */
  const [paying, setPaying] = useState(false);
  /** Something that is not in the products, named in the search and waiting for its price. */
  const [free, setFree] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const adding = useRef(false);
  const [unfinished, setUnfinished] = useState(false);
  const sold = useSold();

  const numbered = useMemo(() => products.filter((p) => p.has_serials).map((p) => p.id), [products]);
  const { data: numbers } = useSerialsInStock(numbered);
  const find = useMemo(() => productFinder(products, { sold, numbers }), [products, sold, numbers]);
  const pieceFor = (typed: string) => {
    const piece = pieceOf(numbers, typed);
    const product = products.find((p) => p.id === piece?.productId);
    // "4G64" may be in a number, but is first of all a name.
    if (!piece || !product || find(typed).some((other) => other !== product)) return undefined;
    return { product, serial: piece.serial };
  };
  const quantityOf = (id: string) => quantityIn(current.sale.lines, id);

  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), HIGHLIGHT);
    return () => clearTimeout(timer);
  }, [highlight]);

  const added = (product: Product) => {
    setDone(null);
    setHighlight(product.id);
    setNotice({ tone: 'success', text: t('{name} added', { name: product.name }) });
  };

  /** Returns the quantity kept in the sale. */
  const setCount = (product: Product, wanted: number): number => {
    // Read from the store: two scans can come before the screen is drawn again.
    const before = useSaleStore.getState().sale.lines;
    if (current.isSaving()) return quantityIn(before, product.id);
    const lines = setQuantity(before, product, wanted);
    const kept = quantityIn(lines, product.id);
    current.change({ lines });
    if (wanted <= kept) setNotice(null);
    else {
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
    const before = quantityIn(useSaleStore.getState().sale.lines, product.id);
    if (setCount(product, before + 1) > before) added(product);
  };

  /** Adds this very piece. A phone's 15-digit IMEI that was never registered goes to the phone still waiting for its number. */
  const readSerial = async (typed: string): Promise<boolean> => {
    const saleId = useSaleStore.getState().sale.id;
    const known = pieceOf(numbers, typed);
    const code = known?.serial ?? typed;
    const owners = known ? [known.productId] : await findSerial(code).catch((): string[] => []);
    const { id, lines } = useSaleStore.getState().sale;
    const waiting = current.waiting ? [] : current.lines.filter((line) => line.missing > 0);
    // Between two models both waiting, only the shopkeeper knows.
    const waits = waiting.length === 1 && /^\d{15}$/.test(code) ? waiting[0].productId : null;
    const product = products.find((p) => owners.includes(p.id) || (owners.length === 0 && p.id === waits));
    if (!product) return false;
    if (id !== saleId || current.isSaving()) {
      setNotice({ tone: 'warning', text: t('{name} was not added: another sale had started. Scan it again.', { name: product.name }) });
      return true;
    }
    if (lines.some((line) => line.productId === product.id && line.serials.includes(code))) {
      setNotice({ tone: 'warning', text: t('This piece is already in the sale: {number}', { number: code }) });
      return true;
    }
    const next = addSerial(lines, product, code);
    if (next.some((line) => line.serials.includes(code))) {
      current.change({ lines: next });
      added(product);
      if (quantityIn(next, product.id) === quantityIn(lines, product.id)) {
        setNotice({
          tone: 'warning',
          text: t('{name}: number {number} is now the one sold. For one more, raise the quantity.', { name: product.name, number: code }),
        });
      }
    } else setCount(product, quantityIn(lines, product.id) + 1);
    return true;
  };

  /** Adds the product with this barcode, reference or serial number, or offers to create it. */
  const readCode = async (typed: string): Promise<boolean> => {
    const code = typed.trim();
    const match = products.find((p) => p.barcode === code) ?? products.find((p) => p.reference?.toLowerCase() === code.toLowerCase());
    if (match) {
      add(match);
      return true;
    }
    if (await readSerial(code)) return true;
    setNotice({
      tone: 'warning',
      text: t('No product has the code {code}', { code }),
      link: { to: `/products/new?barcode=${encodeURIComponent(code)}`, label: t('Add a product') },
    });
    return false;
  };

  // A code read while a button has the focus goes to the search field; otherwise its Enter would press that button.
  // Letters too: references have some. F2 charges, from anywhere on the page.
  const keys = useRef({ charge: () => {} });
  useEffect(() => {
    if (scanning) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (somethingIsOpen()) return;
      if (e.key === 'F2') {
        e.preventDefault();
        // A quantity or a price still being typed counts: leaving the field saves it.
        if (target.matches('input')) target.blur();
        setTimeout(() => keys.current.charge());
        return;
      }
      if (!/^[\p{L}\d]$/u.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      field.current?.focus();
      field.current?.select();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [scanning]);

  // After "New sale", "Empty the sale" or the last line: ready for the next product.
  const nothing = !done && current.lines.length === 0;
  const wasNothing = useRef(nothing);
  const ready = !isLoading && !isError;
  useEffect(() => {
    if (!ready) return;
    if (nothing && wide) focusIfLost(field.current);
    else if (nothing && !wasNothing.current) {
      // On a phone the search is above: back to it, without opening the keyboard.
      const content = document.getElementById('content');
      content?.focus({ preventScroll: true });
      content?.scrollTo(0, 0);
    }
    if (nothing) setPaying(false);
    wasNothing.current = nothing;
  }, [nothing, wide, ready]);

  /** On a phone the keyboard would come back up. */
  const nextProduct = () => {
    if (wide) field.current?.focus();
  };

  const finish = async (save: () => ReturnType<typeof current.charge>) => {
    // A customer typed but not added yet would be lost with the sale.
    if (adding.current && current.lines.length > 0) {
      setUnfinished(true);
      return;
    }
    if (current.lines.length === 0) {
      setNotice({ tone: 'warning', text: t('Add at least one product to the sale.') });
      if (!scanning) field.current?.focus();
      return;
    }
    const result = await save();
    // Not saved: the panel says why.
    if (!result) {
      if (scanning && !current.waiting) {
        setScanning(null);
        setPaying(!wide);
      }
      return;
    }
    setScanning(null);
    if ('where' in result) {
      // On a phone the lines are behind the payment; the customer and the amount are in it.
      setPaying(!wide && result.where !== 'serial' && result.where !== 'price');
      // Once the red field is on screen, and the layer that closed has given the focus back.
      setTimeout(() => {
        const wrong = document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"], #content [aria-invalid="true"]');
        wrong?.focus();
        wrong?.scrollIntoView({ block: 'center' });
      }, 100);
      return;
    }
    setPaying(false);
    setNotice(null);
    setFree(null);
    setDone(result);
    setJustDone(true);
    document.getElementById('content')?.scrollTo(0, 0);
  };
  const charge = () => finish(current.charge);
  keys.current.charge = charge;

  const hold = () => {
    current.hold();
    setNotice({ tone: 'success', text: t('The sale is on hold.') });
  };
  const onAdding = (open: boolean) => {
    adding.current = open;
    setUnfinished(false);
  };
  const panel = <SalePanel current={current} onCharge={charge} onQuote={() => finish(current.quote)} onHold={hold} onAdding={onAdding} unfinished={unfinished} />;

  return (
    <Page>
      {/* The title below is hidden on a phone once the sale is done. */}
      {done && <h1 className="sr-only lg:hidden">{t('New sale')}</h1>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] min-[1200px]:grid-cols-[minmax(0,1fr)_352px] min-[1200px]:gap-8">
        <div className={cn('flex min-w-0 flex-col gap-4', done && 'hidden lg:flex')}>
          <PageHeader title={t('New sale')} />
          {isLoading ? (
            <Skeletons />
          ) : isError ? (
            <div className="flex flex-col items-start gap-3">
              <Message tone="error">{t("Couldn't load the products. Check your connection.")}</Message>
              <Button variant="secondary" onClick={() => refetch()}>
                {t('Try again')}
              </Button>
            </div>
          ) : (
            <>
              <ProductSearch
                products={products}
                find={find}
                pieceFor={pieceFor}
                quantityOf={quantityOf}
                onPick={add}
                onEnter={readCode}
                onFree={setFree}
                inputRef={field}
                action={
                  <Button variant="secondary" onClick={() => setScanning(wide ? 'computer' : 'phone')}>
                    <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
                    {/* Where the page is narrow, the search needs the room. */}
                    <span className="sr-only sm:max-lg:not-sr-only min-[1200px]:not-sr-only">{t('Scan')}</span>
                  </Button>
                }
              />
              {notice?.tone === 'warning' && !scanning && <Notice notice={notice} />}
              <p role="status" className="sr-only">
                {notice?.tone === 'success' && !scanning && notice.text}
              </p>
              {current.noNumbers && (
                <Message tone="warning" className="flex flex-wrap items-center justify-between gap-3">
                  {t("Couldn't load the serial numbers. Check your connection.")}
                  <Button variant="secondary" onClick={current.retryNumbers}>
                    {t('Try again')}
                  </Button>
                </Message>
              )}
              {free !== null && (
                <div className="[container-type:inline-size]">
                  <FreeLine
                    key={free}
                    name={free}
                    onAdd={(name, price) => {
                      setDone(null);
                      current.change({ lines: addFree(useSaleStore.getState().sale.lines, name, price) });
                      setFree(null);
                      nextProduct();
                    }}
                    onCancel={() => setFree(null)}
                  />
                </div>
              )}
              {products.length === 0 ? (
                <EmptyState
                  title={t('Add your first product to start selling.')}
                  action={{ label: t('Add a product'), onClick: () => navigate('/products/new') }}
                />
              ) : (
                <BestSellers products={products} sold={sold} quantityOf={quantityOf} onPick={add} onSeeAll={() => setSeeAll(true)} />
              )}
              <SaleTable current={current} onQuantity={setCount} highlight={highlight} onDone={nextProduct} />
              <HeldSales current={current} products={products} />
            </>
          )}
          {!wide && current.lines.length > 0 && (
            <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-4 border-t bg-bg-surface px-4 py-3 sm:-mx-10 sm:px-10">
              <div>
                <p className="type-small text-text-tertiary">{t('Total')}</p>
                <p className="type-title whitespace-nowrap">{money(current.price.total)}</p>
              </div>
              <Button size="lg" onClick={() => setPaying(true)}>
                {t('Charge')}
              </Button>
            </div>
          )}
        </div>

        {(done || wide) && (
          <aside
            aria-label={t('Current sale')}
            className={cn(
              'flex min-w-0 flex-col self-start lg:sticky lg:top-4 lg:border',
              // Once the sale is done the page scrolls, not the box.
              !done && 'lg:max-h-[calc(100dvh-10rem)]',
              justDone && 'pointer-events-none',
              done && 'gap-6 lg:gap-4 lg:p-4',
            )}
          >
            {done ? <SaleDone key={done.doc.id} sale={done.doc} change={done.change} onNext={() => setDone(null)} /> : panel}
          </aside>
        )}
      </div>

      <DrawerRoot open={paying && !wide} onOpenChange={setPaying}>
        <DrawerContent
          aria-describedby={undefined}
          // The first field is the customer, who is optional: it would only bring the keyboard up.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          <DrawerHeader>
            <DrawerTitle>{t('Charge')}</DrawerTitle>
          </DrawerHeader>
          {panel}
        </DrawerContent>
      </DrawerRoot>
      <AllProducts open={seeAll} onOpenChange={setSeeAll} products={products} find={find} quantityOf={quantityOf} onPick={add} />
      {scanning === 'computer' && (
        <Scanner
          continuous
          message={notice?.tone === 'warning' && <Notice notice={notice} className="-mx-5 -my-3 px-5" />}
          onCode={async (code) => (await readCode(code)) && setScanning(null)}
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
  <div className="flex flex-col gap-4">
    <p role="status" className="sr-only">
      {t('Loading…')}
    </p>
    <Skeleton className="h-14" />
    <Skeleton className="h-24" />
    <Skeleton className="h-40" />
  </div>
);

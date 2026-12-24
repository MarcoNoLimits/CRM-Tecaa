import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Minus, Plus, ScanLine, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AmountInput } from '../../components/shop/amount-input';
import { CustomerPicker, type Customer } from '../../components/shop/customer-picker';
import { PaymentMethods } from '../../components/shop/payment-methods';
import { DocumentActions } from '../../components/shop/document-actions';
import { Receipt } from '../../components/shop/receipt';
import { Scanner } from '../../components/shop/scanner';
import { Skeleton } from '../../components/ui';
import { useCreateDocument, useProducts } from '../../hooks/use-shop';
import { addToCart, cartSubtotal, cashSuggestions, setQuantity, type CartLine } from '../../lib/cart';
import { formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DocumentWithDetails, PaymentMethod, Product } from '../../types/schema';

const primary =
  'w-full py-4 rounded-radius-md bg-accent hover:bg-accent-hover text-base font-[590] text-text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none';

type Step = 'cart' | 'pay' | 'done';

export default function TillPage() {
  const { data: products, isLoading, isError } = useProducts();
  const navigate = useNavigate();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [step, setStep] = useState<Step>('cart');
  const [sale, setSale] = useState<DocumentWithDetails | null>(null);
  const [change, setChange] = useState(0);
  const [discount, setDiscount] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [scanning, setScanning] = useState(false);
  const [unknown, setUnknown] = useState<string>();
  const [category, setCategory] = useState<string | null>(null);

  const categories = useMemo(
    () => [...new Set((products ?? []).map((p) => p.category).filter((c): c is string => Boolean(c)))].sort(),
    [products],
  );
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (products ?? []).filter(
      (p) =>
        (!category || p.category === category) &&
        (!words || p.name.toLowerCase().includes(words) || p.barcode === search.trim()),
    );
  }, [products, search, category]);

  const subtotal = cartSubtotal(lines);
  const total = Math.max(0, subtotal - Number(discount || 0));
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  const add = (product: Product) => {
    if (step === 'done') startOver();
    setStep('cart');
    setLines((current) => addToCart(current, product));
  };

  // A barcode scanner types the code and presses Enter.
  const scan = () => {
    const match = (products ?? []).find((p) => p.barcode && p.barcode === search.trim()) ?? (shown.length === 1 ? shown[0] : null);
    if (match) {
      add(match);
      setSearch('');
    }
  };

  function startOver() {
    setLines([]);
    setDiscount('');
    setSale(null);
    setChange(0);
    setStep('cart');
    setCartOpen(false);
  }

  return (
    <div className="flex h-full">
      {/* Products */}
      <section className="flex-1 min-w-0 flex flex-col">
        <div className="p-4 pb-3 space-y-3">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" />
            <input
              autoFocus={window.innerWidth >= 1024}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && scan()}
              placeholder={t('Search or scan a product')}
              aria-label={t('Search or scan a product')}
              className="w-full pl-10 pr-14 py-3 bg-bg-surface border border-border-default rounded-radius-md text-base text-text-primary placeholder:text-text-quaternary focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="button"
              aria-label={t('Scan with the camera')}
              onClick={() => setScanning(true)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2.5 text-text-secondary hover:text-text-primary"
            >
              <ScanLine size={20} />
            </button>
          </div>
          {categories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              {[null, ...categories].map((name) => (
                <button
                  key={name ?? 'all'}
                  type="button"
                  aria-pressed={category === name}
                  onClick={() => setCategory(name)}
                  className={cn(
                    'px-3.5 py-2 rounded-radius-full text-sm font-[510] whitespace-nowrap transition-colors',
                    category === name
                      ? 'bg-accent text-text-primary'
                      : 'bg-bg-surface text-text-secondary hover:bg-bg-surface-2',
                  )}
                >
                  {name ?? t('All')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-28 lg:pb-4">
          {isError ? (
            <p className="py-16 text-center text-sm text-error">{t("Couldn't load the products. Check your connection.")}</p>
          ) : isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
              {Array.from({ length: 18 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded-radius-lg" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm text-text-tertiary">
                {products?.length ? t('No product matches.') : t('Add your first product to start selling.')}
              </p>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="text-sm font-[510] text-accent-hover hover:underline"
              >
                {t('Go to Products')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
              {shown.map((product) => {
                const inCart = lines.find((line) => line.product.id === product.id)?.quantity;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => add(product)}
                    className={cn(
                      'relative flex flex-col justify-between h-24 p-3 text-left rounded-radius-lg border transition-colors',
                      'bg-bg-surface hover:bg-bg-surface-2 active:bg-bg-surface-2',
                      inCart ? 'border-accent' : 'border-border-default',
                    )}
                  >
                    <span className="text-sm font-[510] leading-snug text-text-primary line-clamp-2 pr-4">{product.name}</span>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm text-text-secondary tabular-nums">{money(product.price)}</span>
                      <span
                        className={cn(
                          'text-xs tabular-nums',
                          product.stock <= 0 ? 'text-error' : product.stock <= product.low_stock ? 'text-warning' : 'text-text-tertiary',
                        )}
                        title={t('In stock')}
                      >
                        {formatNumber(product.stock, 3)}
                      </span>
                    </span>
                    {inCart ? (
                      <span className="absolute top-2 right-2 min-w-5 h-5 px-1 rounded-radius-full bg-accent text-xs font-[590] text-text-primary flex items-center justify-center">
                        {formatNumber(inCart, 3)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {scanning && (
        <Scanner
          key={unknown}
          message={unknown && t('No product has the code {code}', { code: unknown })}
          onCode={(code) => {
            const match = products?.find((p) => p.barcode === code);
            setUnknown(match ? undefined : code);
            if (match) {
              add(match);
              setScanning(false);
            }
          }}
          onClose={() => {
            setUnknown(undefined);
            setScanning(false);
          }}
        />
      )}

      {/* Phone: the total stays in reach */}
      {!cartOpen && lines.length > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="lg:hidden fixed inset-x-4 bottom-20 z-20 flex items-center gap-3 px-4 py-4 rounded-radius-lg bg-accent text-text-primary font-[590] shadow-xl"
        >
          <ShoppingCart size={18} />
          <span className="flex-1 text-left">{t('{count} item|{count} items', { count })}</span>
          <span className="tabular-nums">{money(total)}</span>
        </button>
      )}

      {/* Current sale */}
      <aside
        aria-label={t('Current sale')}
        className={cn(
          'bg-bg-panel border-border-default flex-col lg:static lg:flex lg:w-[380px] lg:shrink-0 lg:border-l',
          cartOpen ? 'fixed inset-0 z-50 flex' : 'hidden',
        )}
      >
        {step === 'done' && sale ? (
          <Done sale={sale} change={change} onNext={startOver} />
        ) : step === 'pay' ? (
          <Pay
            lines={lines}
            discount={Number(discount || 0)}
            total={total}
            onBack={() => setStep('cart')}
            onDone={(created, back) => {
              setSale(created);
              setChange(back);
              setStep('done');
            }}
          />
        ) : (
          <>
            <header className="flex items-center gap-3 px-4 h-14 shrink-0 border-b border-border-default">
              <button type="button" aria-label={t('Back')} onClick={() => setCartOpen(false)} className="lg:hidden p-1 text-text-secondary">
                <ArrowLeft size={20} />
              </button>
              <h1 className="flex-1 text-base font-[590] text-text-primary">{t('Current sale')}</h1>
              {lines.length > 0 && (
                <button
                  type="button"
                  aria-label={t('Empty the cart')}
                  onClick={startOver}
                  className="p-2 text-text-tertiary hover:text-error"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </header>
            <div className="flex-1 overflow-y-auto">
              {lines.length === 0 ? (
                <p className="px-6 py-16 text-center text-sm text-text-tertiary">{t('Tap a product to add it.')}</p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {lines.map((line) => (
                    <CartRow
                      key={line.product.id}
                      line={line}
                      onQuantity={(quantity) => setLines((current) => setQuantity(current, line.product.id, quantity))}
                      onPrice={(price) =>
                        setLines((current) => current.map((l) => (l.product.id === line.product.id ? { ...l, price } : l)))
                      }
                    />
                  ))}
                </ul>
              )}
            </div>
            <footer className="p-4 space-y-3 border-t border-border-default">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="discount" className="text-sm text-text-secondary">
                  {t('Discount')}
                </label>
                <div className="w-36">
                  <AmountInput id="discount" value={discount} onChange={setDiscount} />
                </div>
              </div>
              <div className="flex items-baseline justify-between text-text-primary font-[590]">
                <span>{t('Total')}</span>
                <span className="text-2xl tabular-nums">{money(total)}</span>
              </div>
              <button
                type="button"
                disabled={lines.length === 0 || Number(discount || 0) > subtotal}
                onClick={() => setStep('pay')}
                className={primary}
              >
                {t('Take payment')}
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

function CartRow({
  line,
  onQuantity,
  onPrice,
}: {
  line: CartLine;
  onQuantity: (quantity: number) => void;
  onPrice: (price: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const round = 'w-9 h-9 flex items-center justify-center rounded-radius-md bg-bg-surface hover:bg-bg-surface-2 text-text-primary';

  return (
    <li className="px-4 py-3 space-y-2">
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-[510] text-text-primary">{line.product.name}</span>
        <span className="shrink-0 text-text-primary tabular-nums">{money(line.quantity * line.price)}</span>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={t('One less')} className={round} onClick={() => onQuantity(line.quantity - 1)}>
          {line.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
        </button>
        <input
          key={line.quantity}
          defaultValue={line.quantity}
          inputMode="decimal"
          aria-label={t('Quantity')}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={(e) => {
            const quantity = Number(e.target.value.replace(',', '.'));
            if (Number.isFinite(quantity) && quantity !== line.quantity) onQuantity(quantity);
          }}
          className="w-12 h-9 text-center bg-transparent border border-border-default rounded-radius-md text-sm text-text-primary tabular-nums"
        />
        <button type="button" aria-label={t('One more')} className={round} onClick={() => onQuantity(line.quantity + 1)}>
          <Plus size={14} />
        </button>
        <span className="flex-1" />
        {editing ? (
          <div className="w-32">
            <AmountInput
              label={t('Unit price')}
              value={String(line.price)}
              onChange={(value) => onPrice(Number(value) || 0)}
            />
          </div>
        ) : (
          <button
            type="button"
            title={t('Change the price')}
            onClick={() => setEditing(true)}
            className="text-xs text-text-tertiary hover:text-text-primary underline decoration-dotted underline-offset-4 tabular-nums"
          >
            {t('{price} each', { price: money(line.price) })}
          </button>
        )}
      </div>
    </li>
  );
}

function Pay({
  lines,
  discount,
  total,
  onBack,
  onDone,
}: {
  lines: CartLine[];
  discount: number;
  total: number;
  onBack: () => void;
  onDone: (sale: DocumentWithDetails, change: number) => void;
}) {
  const createDocument = useCreateDocument();
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [credit, setCredit] = useState(false);
  const [received, setReceived] = useState('');

  const given = received === '' ? (credit ? 0 : total) : Number(received);
  const paid = Math.min(given, total);
  const missing = total - paid;
  const change = method === 'cash' ? Math.max(0, given - total) : 0;
  const blocked = missing > 0 && !(credit && customer);

  const confirm = async () => {
    const sale = await createDocument.mutateAsync({
      p_id: crypto.randomUUID(),
        p_type: 'invoice',
      p_items: lines.map((line) => ({
        product_id: line.product.id,
        name: line.product.name,
        quantity: line.quantity,
        unit_price: line.price,
      })),
      p_contact: customer?.contactId ?? null,
      p_company: customer?.companyId ?? null,
      p_discount: discount,
      p_method: method,
      p_paid: paid,
    });
    onDone(sale, change);
  };

  return (
    <>
      <header className="flex items-center gap-3 px-4 h-14 shrink-0 border-b border-border-default">
        <button type="button" aria-label={t('Back')} onClick={onBack} className="p-1 text-text-secondary hover:text-text-primary">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-base font-[590] text-text-primary">{t('Payment')}</h1>
        <span className="text-xl font-[590] text-text-primary tabular-nums">{money(total)}</span>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <PaymentMethods value={method} onChange={setMethod} />

        <div className="space-y-2">
          <label htmlFor="received" className="block text-sm text-text-secondary">
            {credit ? t('Paid now') : t('Amount received')}
          </label>
          <AmountInput
            id="received"
            value={received === '' ? String(given) : received}
            onChange={(value) => setReceived(value === '' ? '0' : value)}
            className="py-3 text-lg"
          />
          {method === 'cash' && !credit && (
            <div className="flex flex-wrap gap-2">
              {cashSuggestions(total).map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setReceived(String(amount))}
                  className="px-3 py-2 rounded-radius-md bg-bg-surface border border-border-default text-sm text-text-primary hover:bg-bg-surface-2 tabular-nums"
                >
                  {money(amount)}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="flex items-center gap-3 text-sm text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={credit}
            onChange={(e) => {
              setCredit(e.target.checked);
              setReceived('');
            }}
            className="w-5 h-5 accent-accent"
          />
          {t('The customer pays later')}
        </label>

        <div className="space-y-2">
          <p className="text-sm text-text-secondary">
            {credit ? t('Customer') : t('Customer (optional, to send the receipt)')}
          </p>
          <CustomerPicker value={customer} onChange={setCustomer} />
        </div>
      </div>
      <footer className="p-4 space-y-3 border-t border-border-default">
        {change > 0 && (
          <div className="flex items-baseline justify-between text-text-primary">
            <span>{t('Change to give back')}</span>
            <span className="text-xl font-[590] tabular-nums">{money(change)}</span>
          </div>
        )}
        {missing > 0 && (
          <div className={cn('flex items-baseline justify-between', credit ? 'text-warning' : 'text-error')}>
            <span>{credit ? t('Still to pay') : t('Missing')}</span>
            <span className="text-xl font-[590] tabular-nums">{money(missing)}</span>
          </div>
        )}
        {credit && !customer && <p className="text-sm text-text-tertiary">{t('Choose who will pay later.')}</p>}
        {createDocument.isError && (
          <p className="text-sm text-error">
            {t('The sale was not saved: {reason}', { reason: t((createDocument.error as Error).message) })}
          </p>
        )}
        <button type="button" disabled={blocked || createDocument.isPending} onClick={confirm} className={primary}>
          {createDocument.isPending ? t('Saving…') : t('Confirm the sale')}
        </button>
      </footer>
    </>
  );
}

function Done({ sale, change, onNext }: { sale: DocumentWithDetails; change: number; onNext: () => void }) {
  return (
    <>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="flex items-center gap-3 pt-2">
          <span className="w-10 h-10 rounded-radius-full bg-success flex items-center justify-center text-text-primary">
            <Check size={20} />
          </span>
          <div>
            <h1 className="text-base font-[590] text-text-primary">{t('Sale saved')}</h1>
            {change > 0 && (
              <p className="text-sm text-text-secondary">{t('Give back {amount}', { amount: money(change) })}</p>
            )}
          </div>
        </div>
        <Receipt doc={sale} />
      </div>
      <footer className="p-4 space-y-2 border-t border-border-default">
        <DocumentActions doc={sale} />
        <button type="button" onClick={onNext} className={primary}>
          {t('New sale')}
        </button>
      </footer>
    </>
  );
}

import { useEffect, useState } from 'react';
import { ScanBarcode, Truck } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useOrg, useReceiveDelivery, useSuppliers } from '../../hooks/use-shop';
import { money } from '../../lib/format';
import { resendText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import {
  addProduct,
  deliveryItems,
  findByCode,
  isComplete,
  loadDraft,
  newDraft,
  readLine,
  type RestockDraft,
  type RestockLine,
  saveDraft,
} from '../../lib/restock';
import type { Product } from '../../types/schema';
import { Scanner } from '../shop/scanner';
import { stockLevel } from '../shop/status';
import { Button, EmptyState, Field, Input, Message, Segmented, WithPanel } from '../ui';
import { Done, type DoneDelivery } from './done';
import { LineCard, quantityFieldId } from './line-card';
import { LowStock } from './low-stock';
import { ProductSearch } from './product-search';
import { NEW_SUPPLIER, SupplierField } from './supplier-field';

export function RestockForm({ products, refreshing }: { products: Product[]; refreshing: boolean }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: org } = useOrg();
  const { data: suppliers } = useSuppliers();
  const receive = useReceiveDelivery();
  const [draft, setDraft] = useState(loadDraft);
  const [scanning, setScanning] = useState(false);
  const [checked, setChecked] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  // Kept from the moment of sending: the shop's stock is refreshed before the answer arrives.
  const [sent, setSent] = useState<DoneDelivery | null>(null);

  useEffect(() => saveDraft(draft), [draft]);

  const change = (values: Partial<RestockDraft>) => setDraft((current) => ({ ...current, ...values }));
  const changeLine = (id: string, values: Partial<RestockLine>) =>
    setDraft((current) => ({ ...current, lines: current.lines.map((line) => (line.product_id === id ? { ...line, ...values } : line)) }));

  const add = (added: Product[], scanned = false) => {
    setDraft((current) => ({ ...current, lines: added.reduce((lines, product) => addProduct(lines, product, scanned), current.lines) }));
    setFocus(added[0].id);
  };

  const addCode = (code: string) => {
    const product = findByCode(products, code);
    if (product) return add([product], true);
    // Written now: this screen is gone before the next save.
    saveDraft({ ...draft, waiting: code });
    navigate(`/products/new?barcode=${encodeURIComponent(code)}`);
  };

  // /restock?product=ID starts with that product. A product created a moment ago may still be on its way.
  const wanted = params.get('product');
  // biome-ignore lint/correctness/useExhaustiveDependencies: add and setParams change at every render
  useEffect(() => {
    if (!wanted) return;
    const product = products.find(({ id }) => id === wanted);
    if (!product && refreshing) return;
    if (product) add([product]);
    setParams({}, { replace: true });
  }, [wanted, products, refreshing]);

  // Back from creating the product of an unknown barcode.
  // biome-ignore lint/correctness/useExhaustiveDependencies: add and change are new at every render
  useEffect(() => {
    const product = draft.waiting && products.find(({ barcode }) => barcode === draft.waiting);
    if (!product) return;
    add([product]);
    change({ waiting: null });
  }, [draft.waiting, products]);

  useEffect(() => {
    if (!focus) return;
    document.getElementById(quantityFieldId(focus))?.focus();
    setFocus(null);
  }, [focus]);

  const live = draft.lines.flatMap((line) => {
    const product = products.find(({ id }) => id === line.product_id);
    return product ? [{ line, product, reading: readLine(line, product, org?.currency) }] : [];
  });

  if (sent && receive.isSuccess) {
    return (
      <Done
        delivery={sent}
        products={products}
        onAgain={() => {
          setSent(null);
          receive.reset();
        }}
      />
    );
  }

  const rows = live.map((row) => ({ ...row, ...sent?.rows.find(({ product }) => product.id === row.product.id) }));
  const total = rows.reduce((sum, { reading }) => sum + reading.total, 0);
  const running = products.filter((product) => stockLevel(product) !== 'ok' && !draft.lines.some((line) => line.product_id === product.id));
  const linesReady = rows.every(({ reading }) => isComplete(reading));
  const supplierError =
    draft.supplier === NEW_SUPPLIER
      ? t('Save this supplier first, or cancel.')
      : !draft.paid && !draft.supplier
        ? t('Choose the supplier you will pay later.')
        : null;

  const save = () => {
    if (sent) return;
    setChecked(true);
    if (rows.length === 0 || !linesReady || supplierError) {
      // Once the red fields are on screen.
      setTimeout(() => document.querySelector<HTMLElement>('[data-restock] [aria-invalid="true"]')?.focus());
      return;
    }
    setSent({
      rows: rows.map(({ product, reading }) => ({ product, reading })),
      total,
      paid: draft.paid,
      supplier: suppliers?.find(({ id }) => id === draft.supplier)?.name ?? null,
    });
    receive.mutate(
      {
        p_id: draft.id,
        p_items: deliveryItems(rows),
        p_supplier: draft.supplier || null,
        p_supplier_invoice: draft.invoice.trim() || null,
        p_paid: draft.paid,
      },
      {
        onSuccess: () => {
          setDraft(newDraft());
          setChecked(false);
        },
        onError: () => setSent(null),
      },
    );
  };

  const panel = (
    <>
      <SupplierField value={draft.supplier} onChange={(supplier) => change({ supplier })} error={checked ? supplierError : null} />
      <Field label={t('Supplier’s invoice number')}>
        <Input autoComplete="off" placeholder={t('Optional')} value={draft.invoice} onChange={(e) => change({ invoice: e.target.value })} />
      </Field>
      <Segmented
        label={t('Payment to the supplier')}
        columns={2}
        options={[
          { value: 'paid', label: t('Paid') },
          { value: 'later', label: t('Pay later') },
        ]}
        value={draft.paid ? 'paid' : 'later'}
        onChange={(value) => change({ paid: value === 'paid' })}
      />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-text-primary pt-4">
        <span className="type-label">{t('Total')}</span>
        <span className="type-title whitespace-nowrap">{money(total)}</span>
      </div>
      {checked && !linesReady && <Message tone="error">{t('Fill in what is marked in red, then try again.')}</Message>}
      {receive.isError && (
        <Message tone="error">
          <p>{resendText(receive.error)}</p>
          {(receive.error as Error).message === 'This delivery was already saved with other contents' && (
            <>
              <p>{t('You can see it in the list of deliveries on this page.')}</p>
              <button
                type="button"
                className="py-2.5 text-left underline underline-offset-2 hover:text-text-primary"
                onClick={() => {
                  setDraft(newDraft());
                  setChecked(false);
                  receive.reset();
                }}
              >
                {t('Start a new delivery')}
              </button>
            </>
          )}
        </Message>
      )}
      <Button size="lg" isLoading={receive.isPending} onClick={save}>
        {t('Add to stock')}
      </Button>
    </>
  );

  return (
    <div data-restock>
      <WithPanel panel={panel} panelLabel={t('Supplier and payment')}>
        <fieldset disabled={receive.isPending} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">{t('Products received')}</legend>
          {rows.length === 0 && (
            <EmptyState icon={Truck} title={t('No product in this delivery yet.')} description={t('Scan the first product, or look for its name below.')} />
          )}
          {rows.map(({ line, product, reading }) => (
            <LineCard
              key={product.id}
              product={product}
              line={line}
              reading={reading}
              checked={checked}
              onChange={(values) => changeLine(product.id, values)}
              onRemove={() => change({ lines: draft.lines.filter(({ product_id }) => product_id !== product.id) })}
            />
          ))}
          <ProductSearch products={products} error={checked && rows.length === 0 && t('Add at least one product.')} onPick={(product) => add([product])} onCode={addCode} />
          <Button variant="secondary" className="self-start" onClick={() => setScanning(true)}>
            <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
            {rows.length === 0 ? t('Scan a product') : t('Scan the next product')}
          </Button>
          <LowStock products={running} onAdd={add} />
        </fieldset>
      </WithPanel>
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onCode={(code) => {
            setScanning(false);
            addCode(code);
          }}
        />
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { useAdjustStock, useCountStock, useOrg, useProducts, useSaveProduct } from '../../hooks/use-shop';
import { lookUpBarcode } from '../../lib/barcode';
import { quantity } from '../../lib/documents';
import { currencySymbol, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';
import { Scanner } from '../shop/scanner';
import { Button, Checkbox, Field, Input, Message, NativeSelect, NumberInput, WithPanel } from '../ui';
import { AmountInput } from '../shop/amount-input';
import { alreadyUsed, draftFrom, draftPrices, draftToInput, emptyDraft, type ProductDraft, saveError, shownReference } from './draft';
import { ListOrNew, supplierTexts } from './list-or-new';
import { PhotoPicker } from './photo-picker';
import { useSupplierChoice } from './use-supplier-choice';

interface ProductFormProps {
  /** The product to change. Left out, the form adds a new one. */
  product?: Product;
  /** What a new product starts with. */
  initial?: ProductDraft;
  onSaved: (id: string) => void;
  /** More buttons under the green one. */
  actions?: React.ReactNode;
}

const wrap = 'flex flex-wrap gap-6';
const newIds = () => ({ product: crypto.randomUUID(), stock: crypto.randomUUID() });

/** Everything about a product, for a new one as for a change. */
export function ProductForm({ product, initial, onSaved, actions }: ProductFormProps) {
  const { data: products = [] } = useProducts();
  const { data: org } = useOrg();
  const suppliers = useSupplierChoice();
  const saveProduct = useSaveProduct();
  const adjustStock = useAdjustStock();
  const countStock = useCountStock();

  const [draft, setDraft] = useState(() => initial ?? (product ? draftFrom(product) : emptyDraft()));
  const [more, setMore] = useState(() => Boolean(draft.brand || draft.unit || draft.description));
  const [scanning, setScanning] = useState(false);
  const [looking, setLooking] = useState(false);
  /** True once the person tried to save: what is missing turns red. */
  const [checked, setChecked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState<'one' | 'another' | null>(null);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');
  /** A new product and its first stock have their own ids, so trying again finishes the job instead of doing it twice. */
  const [ids, setIds] = useState(newIds);
  /** A new product that was saved while its stock was not, and the stock that was asked for. */
  const [halfSaved, setHalfSaved] = useState<{ id: string; pieces: number }>();

  const set = (values: Partial<ProductDraft>) => {
    setAdded('');
    setDraft((current) => ({ ...current, ...values }));
  };

  const lookUp = async (code: string) => {
    setLooking(true);
    const found = await lookUpBarcode(code);
    setLooking(false);
    // Never replace a name already typed, nor name another product.
    if (found) setDraft((now) => (now.barcode === code && !now.name ? { ...now, name: found } : now));
  };

  const firstCode = useRef(product ? '' : draft.barcode);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only for the code the page was opened with
  useEffect(() => {
    if (firstCode.current) lookUp(firstCode.current);
    firstCode.current = '';
  }, []);

  const ownId = product?.id ?? halfSaved?.id;
  const { pays, profit } = draftPrices(draft, org?.currency);
  const reference = shownReference(draft, products);
  const sameCode = alreadyUsed(products, ownId, 'barcode', draft.barcode);
  const sameReference = alreadyUsed(products, ownId, 'reference', draft.reference);
  const incomplete = !draft.name.trim() || draft.price === '' || Boolean(sameCode || sameReference);
  const taxRate = Number(org?.tax_rate ?? 0);
  const categories = [...new Set(products.map((p) => p.category).concat(product?.category ?? null))]
    .filter((category): category is string => Boolean(category))
    .sort((a, b) => a.localeCompare(b));
  const units = [...new Set([t('Piece'), t('Kilo'), t('Litre'), t('Box'), draft.unit])].filter(Boolean);

  const save = async (another: boolean) => {
    if (saving) return;
    setChecked(true);
    if (incomplete) {
      // Once the red fields are on screen.
      setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(another ? 'another' : 'one');
    setError('');
    try {
      const supplier = await suppliers.resolve(draft.supplier, draft.newSupplier);
      const id = await saveProduct.mutateAsync({ id: ownId, newId: ids.product, ...draftToInput(draft, supplier, org?.currency) });
      const pieces = Number(draft.quantity || 0);
      if (!product && !draft.hasSerials && pieces > 0) {
        setHalfSaved(halfSaved ?? { id, pieces });
        // Another quantity than the first time: a count is right whether or not that one had gone through.
        if (halfSaved && halfSaved.pieces !== pieces) await countStock.mutateAsync({ p_product: id, p_counted: pieces });
        else await adjustStock.mutateAsync({ p_id: ids.stock, p_product: id, p_change: pieces, p_reason: 'restock' });
      }
      // The buttons stay blocked until this form is gone.
      if (!another) return onSaved(id);
      setSaving(null);
      setChecked(false);
      setHalfSaved(undefined);
      setIds(newIds());
      setAdded(draft.name.trim());
      setDraft(emptyDraft());
      document.getElementById('product-name')?.focus();
    } catch (reason) {
      setError(saveError(reason));
      setSaving(null);
    }
  };

  const panel = (
    <>
      <h2 className="type-label">{t('In your products')}</h2>
      <div className="flex min-h-32 flex-col justify-between gap-3 border bg-bg-surface p-4">
        <div>
          <p className="type-label break-words">{draft.name || t('Product name')}</p>
          <p className="type-mono text-text-tertiary">{reference}</p>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <span className="type-mono">{money(pays)}</span>
          <span className="text-sm">
            {t('{quantity} left', { quantity: quantity(product ? Number(product.stock) : draft.hasSerials ? 0 : Number(draft.quantity || 0)) })}
          </span>
        </div>
      </div>
      {added && <Message tone="success">{t('{name} is in your products', { name: added })}</Message>}
      {error && <Message tone="error">{t(error)}</Message>}
      <Button type="submit" size="lg" isLoading={saving === 'one'} disabled={saving !== null}>
        {product ? t('Save') : t('Save product')}
      </Button>
      {!product && (
        <Button variant="secondary" className="px-2" isLoading={saving === 'another'} disabled={saving !== null} onClick={() => save(true)}>
          {t('Save and add another')}
        </Button>
      )}
      {actions}
    </>
  );

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <WithPanel panel={panel} panelLabel={t('Save product')} panelClassName="flex-[1_1_min(336px,100%)] bg-bg-panel">
          <Card title={t('The product')}>
            <div className={wrap}>
              <PhotoPicker photo={draft.photo} onChange={(photo) => set({ photo })} />
              <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-5">
                <Field label={t('Name')} error={checked && !draft.name.trim() && t('Write the product’s name')} hint={looking && t('Looking for the name online…')}>
                  <Input id="product-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <ListOrNew
                  label={t('Type')}
                  none={t('No type')}
                  add={t('Add a type')}
                  newLabel={t('Name of the new type')}
                  options={categories.map((category) => ({ value: category, label: category }))}
                  value={draft.category}
                  onChange={(category) => set({ category })}
                  newName={draft.newCategory}
                  onNewName={(newCategory) => set({ newCategory })}
                />
              </div>
            </div>
          </Card>

          <Card title={t('How to recognise it')}>
            <div className={wrap}>
              <Field
                label={t('Reference')}
                className="flex-[1_1_200px]"
                error={sameReference && t('Already used by {name}', { name: sameReference.name })}
                hint={!product && (draft.reference === null ? t('Made for you. You can change it') : t('Your own code'))}
              >
                <Input
                  value={reference}
                  onChange={(e) => set({ reference: e.target.value.toUpperCase() })}
                  onBlur={() => draft.reference?.trim() === '' && set({ reference: product?.reference ?? null })}
                />
              </Field>
              <div className="flex min-w-0 flex-[1_1_280px] flex-wrap items-start gap-2">
                <Field
                  label={t('Barcode')}
                  className="flex-[1_1_140px]"
                  error={sameCode && t('Already used by {name}', { name: sameCode.name })}
                  hint={t('Leave it empty if the product has none')}
                >
                  <Input
                    value={draft.barcode}
                    placeholder={t('Optional')}
                    onChange={(e) => set({ barcode: e.target.value })}
                    // A barcode reader ends with Enter, which must not save a half-filled product.
                    onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  />
                </Field>
                <Button variant="secondary" className="mt-8" onClick={() => setScanning(true)}>
                  <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
                  {t('Scan')}
                </Button>
              </div>
            </div>
            <Tick checked={draft.hasSerials} onChange={(hasSerials) => set({ hasSerials })}>
              {t('Each piece has its own serial number (phones, computers)')}
            </Tick>
            {draft.hasSerials && (
              <p className="type-small text-text-tertiary">
                {t('You will scan one serial number per piece when goods arrive and when you sell.')}
              </p>
            )}
          </Card>

          <Card title={t('Price, {currency}', { currency: currencySymbol() })}>
            <div className={wrap}>
              <Field label={t('Buying price')} className="flex-[1_1_160px]">
                <AmountInput value={draft.cost} onChange={(cost) => set({ cost })} />
              </Field>
              <Field label={t('Selling price')} className="flex-[1_1_160px]" error={checked && draft.price === '' && t('Write the selling price')}>
                <AmountInput id="product-price" value={draft.price} onChange={(price) => set({ price })} />
              </Field>
              {draft.addTax && (
                <Field label={t('Tax, %')} className="flex-[1_1_160px]">
                  <NumberInput decimals={2} value={draft.taxRate} onChange={(rate) => set({ taxRate: rate })} />
                </Field>
              )}
            </div>
            {taxRate > 0 && (
              <Tick checked={draft.addTax} onChange={(addTax) => set({ addTax, taxRate: String(taxRate) })}>
                {t('Add tax to the selling price')}
              </Tick>
            )}
            {Number(draft.price) > 0 && (draft.addTax || Number(draft.cost) > 0) && (
              <Message tone={profit < 0 ? 'error' : 'success'}>
                {[
                  draft.addTax && t('The customer pays {amount} with tax.', { amount: money(pays) }),
                  Number(draft.cost) > 0 &&
                    (profit < 0
                      ? t('You lose {amount} per piece.', { amount: money(-profit) })
                      : t('You earn {amount} per piece.', { amount: money(profit) })),
                ]
                  .filter(Boolean)
                  .join(' ')}
              </Message>
            )}
          </Card>

          <Card title={t('Stock')}>
            <div className={wrap}>
              {!product && !draft.hasSerials && (
                <Field label={t('In the shop')} className="flex-[1_1_160px]">
                  <NumberInput value={draft.quantity} onChange={(pieces) => set({ quantity: pieces })} />
                </Field>
              )}
              <Field label={t('Warn me at')} className="flex-[1_1_160px]">
                <NumberInput value={draft.lowStock} onChange={(lowStock) => set({ lowStock })} />
              </Field>
              <ListOrNew
                {...supplierTexts()}
                className="flex-[1_1_200px]"
                options={suppliers.options}
                value={draft.supplier}
                onChange={(supplier) => set({ supplier })}
                newName={draft.newSupplier}
                onNewName={(newSupplier) => set({ newSupplier })}
              />
            </div>
            {!product && draft.hasSerials && (
              <p className="type-small text-text-tertiary">
                {t('Save the product first. You will then add the pieces with their serial numbers in Restock.')}
              </p>
            )}
          </Card>

          <div className="flex flex-col items-start gap-3">
            <Button variant="ghost" className="px-0" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? t('Hide the details') : t('Add brand, unit or description')}
            </Button>
            {more && (
              <Card className="w-full">
                <div className={wrap}>
                  <Field label={t('Brand')} className="flex-[1_1_200px]">
                    <Input value={draft.brand} onChange={(e) => set({ brand: e.target.value })} />
                  </Field>
                  <Field label={t('Sold by the')} className="flex-[1_1_200px]">
                    <NativeSelect value={draft.unit} onChange={(e) => set({ unit: e.target.value })}>
                      <option value="">{t('Not specified')}</option>
                      {units.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit.charAt(0).toUpperCase() + unit.slice(1)}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </div>
                <Field label={t('Description')}>
                  <Input value={draft.description} onChange={(e) => set({ description: e.target.value })} />
                </Field>
              </Card>
            )}
          </div>
        </WithPanel>
      </form>
      {/* Outside the form: the scanner has its own. */}
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onCode={(code) => {
            setScanning(false);
            set({ barcode: code });
            if (!draft.name) lookUp(code);
          }}
        />
      )}
    </>
  );
}

function Card({ title, className = '', children }: { title?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex flex-col gap-5 border p-4 sm:p-6 ${className}`}>
      {title && <h2 className="type-label">{title}</h2>}
      {children}
    </section>
  );
}

function Tick({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: string }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the checkbox is inside
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <Checkbox checked={checked} onCheckedChange={(on) => onChange(on === true)} />
      {children}
    </label>
  );
}

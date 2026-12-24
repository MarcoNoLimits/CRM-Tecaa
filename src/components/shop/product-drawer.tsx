import { useEffect, useState } from 'react';
import { useProducts, useAdjustStock, useDeleteProduct, useSaveProduct, useStockMovements } from '../../hooks/use-shop';
import { lookUpBarcode } from '../../lib/barcode';
import { format, formatNumber, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Product, StockMovement } from '../../types/schema';
import { Button, Input } from '../ui';
import { ConfirmButton } from '../ui/confirm-button';
import {
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
} from '../ui/drawer';
import { AmountInput } from './amount-input';

interface ProductDrawerProps {
  open: boolean;
  product: Product | null;
  /** A scanned code for a new product; its name is looked up online. */
  barcode?: string;
  onClose: () => void;
  /** Called instead of onClose after saving, to go on to the next scan. */
  onSaved?: () => void;
}

export function ProductDrawer({ open, product, barcode, onClose, onSaved }: ProductDrawerProps) {
  return (
    <DrawerRoot open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{product ? product.name : t('New product')}</DrawerTitle>
          <DrawerDescription>
            {product
              ? t('{count} in stock', { count: formatNumber(product.stock, 3) })
              : t('A name and a price are enough to start.')}
          </DrawerDescription>
        </DrawerHeader>
        <ProductForm
          key={product?.id ?? barcode ?? 'new'}
          product={product}
          scanned={barcode}
          onClose={onClose}
          onSaved={onSaved ?? onClose}
        />
      </DrawerContent>
    </DrawerRoot>
  );
}

const amount = (value: number | undefined) => (value ? String(value) : '');

function ProductForm({
  product,
  scanned,
  onClose,
  onSaved,
}: {
  product: Product | null;
  scanned?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { data: products } = useProducts();
  const save = useSaveProduct();
  const remove = useDeleteProduct();
  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(amount(product?.price));
  const [cost, setCost] = useState(amount(product?.cost));
  const [category, setCategory] = useState(product?.category ?? '');
  const [barcode, setBarcode] = useState(product?.barcode ?? scanned ?? '');
  const [stock, setStock] = useState('');
  const [looking, setLooking] = useState(Boolean(scanned) && !product);
  const [lowStock, setLowStock] = useState(String(product?.low_stock ?? 5));

  useEffect(() => {
    if (!scanned || product) return;
    let current = true;
    lookUpBarcode(scanned).then((found) => {
      if (!current) return;
      setLooking(false);
      // Never replace something the person already typed.
      if (found) setName((typed) => typed || found);
    });
    return () => {
      current = false;
    };
  }, [scanned, product]);

  const categories = [...new Set((products ?? []).map((p) => p.category).filter(Boolean))] as string[];
  const profit = Number(price) - Number(cost);
  const taken = barcode.trim() !== '' && products?.find((p) => p.barcode === barcode.trim() && p.id !== product?.id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await save.mutateAsync({
      id: product?.id,
      name: name.trim(),
      price: Number(price || 0),
      cost: Number(cost || 0),
      category: category.trim() || null,
      barcode: barcode.trim() || null,
      low_stock: Number(lowStock || 0),
      stock: product ? undefined : Number(stock || 0),
    });
    onSaved();
  };

  return (
    <>
      <DrawerBody className="space-y-6">
        {product && <StockEditor product={product} />}

        <form id="product-form" onSubmit={submit} className="space-y-4">
          <Row label={t('Name')} id="product-name">
            <Input id="product-name" value={name} onChange={(e) => setName(e.target.value)} required />
            {looking && <p className="mt-1.5 text-xs text-text-tertiary">{t('Looking for the name online…')}</p>}
          </Row>
          <div className="grid grid-cols-2 gap-3">
            <Row label={t('Selling price')} id="product-price">
              <AmountInput id="product-price" value={price} onChange={setPrice} />
            </Row>
            <Row label={t('Buying price')} id="product-cost">
              <AmountInput id="product-cost" value={cost} onChange={setCost} />
            </Row>
          </div>
          {Number(cost) > 0 && Number(price) > 0 && (
            <p className={`text-sm ${profit < 0 ? 'text-error' : 'text-text-tertiary'}`}>
              {profit < 0
                ? t('You lose {amount} on each sale.', { amount: money(-profit) })
                : t('You earn {amount} on each sale.', { amount: money(profit) })}
            </p>
          )}
          <Row label={t('Category')} id="product-category">
            <Input id="product-category" list="categories" value={category} onChange={(e) => setCategory(e.target.value)} />
            <datalist id="categories">
              {categories.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </Row>
          <Row label={t('Barcode')} id="product-barcode">
            <Input
              id="product-barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              // A scanner ends with Enter, which must not save a half-filled product.
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            />
            {taken && <p className="mt-1.5 text-xs text-error">{t('Already used by {name}', { name: taken.name })}</p>}
          </Row>
          <div className="grid grid-cols-2 gap-3">
            {!product && (
              <Row label={t('Quantity in stock')} id="product-stock">
                <Input
                  id="product-stock"
                  inputMode="decimal"
                  value={stock}
                  onChange={(e) => setStock(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
                />
              </Row>
            )}
            <Row label={t('Warn me at')} id="product-low">
              <Input
                id="product-low"
                inputMode="decimal"
                value={lowStock}
                onChange={(e) => setLowStock(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
              />
            </Row>
          </div>
          {save.isError && <p className="text-sm text-error">{t("Couldn't save the product. Try again.")}</p>}
        </form>

        {product && <History productId={product.id} />}
      </DrawerBody>
      <DrawerFooter>
        {product && (
          <ConfirmButton className="mr-auto" onConfirm={() => remove.mutate(product.id, { onSuccess: onClose })} />
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button size="sm" type="submit" form="product-form" disabled={save.isPending || !name.trim() || Boolean(taken)}>
          {save.isPending ? t('Saving…') : onSaved !== onClose && !product ? t('Save and scan the next one') : t('Save')}
        </Button>
      </DrawerFooter>
    </>
  );
}

function Row({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-[510] text-text-secondary">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Two everyday jobs: goods arrived, or the shelf doesn't match the count. */
function StockEditor({ product }: { product: Product }) {
  const adjust = useAdjustStock();
  const [value, setValue] = useState('');
  const number = Number(value);
  const difference = number - product.stock;
  const finish = { onSuccess: () => setValue('') };

  return (
    <div className="p-4 space-y-3 bg-bg-surface border border-border-default rounded-radius-lg">
      <Row label={t('Update the stock')} id="stock-change">
        <Input
          id="stock-change"
          inputMode="decimal"
          placeholder={t('Quantity')}
          value={value}
          onChange={(e) => setValue(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
        />
      </Row>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!(number > 0) || adjust.isPending}
          onClick={() => adjust.mutate({ p_product: product.id, p_change: number, p_reason: 'restock' }, finish)}
        >
          {t('Goods received')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={value === '' || difference === 0 || adjust.isPending}
          onClick={() => adjust.mutate({ p_product: product.id, p_change: difference, p_reason: 'correction' }, finish)}
        >
          {t('This is what I counted')}
        </Button>
      </div>
      {adjust.isError && <p className="text-sm text-error">{t((adjust.error as Error).message)}</p>}
    </div>
  );
}

const REASONS: Record<StockMovement['reason'], string> = {
  sale: 'Sold',
  refund: 'Returned',
  restock: 'Goods received',
  correction: 'Count corrected',
  removal: 'Taken out',
  count: 'Counted',
  delivery: 'Delivery',
  import: 'Imported',
};

function History({ productId }: { productId: string }) {
  const { data: movements } = useStockMovements(productId);
  if (!movements?.length) return null;
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-[590] text-text-primary">{t('Latest stock changes')}</h2>
      <ul className="divide-y divide-border-subtle">
        {movements.map((movement) => (
          <li key={movement.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="flex-1 text-text-secondary">{t(REASONS[movement.reason])}</span>
            <span className="text-xs text-text-tertiary">{format(new Date(movement.created_at), 'MMM d, HH:mm')}</span>
            <span className={`w-14 text-right tabular-nums ${movement.change > 0 ? 'text-success' : 'text-text-primary'}`}>
              {movement.change > 0 ? '+' : ''}
              {formatNumber(movement.change, 3)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

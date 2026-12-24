import { useEffect, useRef, useState } from 'react';
import { useSaveProduct, useSuppliers } from '../../hooks/use-shop';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Product } from '../../types/schema';
import { Button } from '../ui';
import { saveError } from './draft';
import { ListOrNew, supplierTexts } from './list-or-new';
import { useSupplierChoice } from './use-supplier-choice';

/** The row of facts at the top of a product's page. */
export function ProductFacts({ product }: { product: Product }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] border">
      <Fact name={t('Reference')} mono>
        {product.reference}
      </Fact>
      <Fact name={t('Barcode')} mono>
        {product.barcode ?? t('None')}
      </Fact>
      <Fact name={t('Selling price')}>{money(product.price)}</Fact>
      <Fact name={t('Buying price')}>{Number(product.cost) > 0 ? money(product.cost) : t('Not specified')}</Fact>
      <SupplierFact product={product} />
      {product.description && (
        <div className="col-span-full flex min-w-0 flex-col gap-1 px-5 py-4">
          <dt className="type-small text-text-tertiary">{t('Description')}</dt>
          <dd className="break-words">{product.description}</dd>
        </div>
      )}
    </dl>
  );
}

function Fact({ name, mono, children }: { name: string; mono?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-5 py-4">
      <dt className="type-small text-text-tertiary">{name}</dt>
      <dd className={mono ? 'break-all font-mono' : 'type-label break-words'}>{children}</dd>
    </div>
  );
}

function SupplierFact({ product }: { product: Product }) {
  const { data: suppliers } = useSuppliers();
  const choice = useSupplierChoice();
  const save = useSaveProduct();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState('');
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) box.current?.querySelector('select')?.focus();
  }, [open]);

  const submit = async () => {
    setError('');
    try {
      const supplier_id = await choice.resolve(picked, newName);
      const { id, name, price, cost, low_stock } = product;
      await save.mutateAsync({ id, name, price, cost, low_stock, supplier_id });
      setOpen(false);
    } catch (reason) {
      setError(saveError(reason));
    }
  };

  return (
    <div className={cn('flex min-w-0 flex-col items-start gap-1 px-5 py-4', open && 'col-span-full')}>
      <dt className="type-small text-text-tertiary">{t('Supplier')}</dt>
      <dd ref={box} className="flex w-full min-w-0 flex-col items-start gap-2">
        {open ? (
          <>
            <ListOrNew
              {...supplierTexts()}
              hideLabel
              className="w-full"
              options={choice.options}
              value={picked}
              onChange={setPicked}
              newName={newName}
              onNewName={setNewName}
            />
            {error && (
              <p role="alert" className="type-small text-error">
                {t(error)}
              </p>
            )}
            <Button variant="secondary" isLoading={save.isPending} onClick={submit}>
              {t('Save')}
            </Button>
          </>
        ) : (
          <>
            <span className="type-label max-w-full break-words">
              {suppliers?.find((supplier) => supplier.id === product.supplier_id)?.name ?? t('No supplier chosen')}
            </span>
            <Button
              variant="ghost"
              className="px-0"
              aria-label={t('Change the supplier')}
              onClick={() => {
                setPicked(product.supplier_id ?? '');
                setNewName('');
                setOpen(true);
              }}
            >
              {t('Change')}
            </Button>
          </>
        )}
      </dd>
    </div>
  );
}

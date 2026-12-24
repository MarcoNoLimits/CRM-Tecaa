import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ProductFacts } from '../../components/products/product-facts';
import { ProductForm } from '../../components/products/product-form';
import { StockHistory } from '../../components/products/stock-history';
import { StockPanel } from '../../components/products/stock-panel';
import { Button, ButtonLink, ConfirmButton, Message, Page, PageHeader, Section, Skeleton, WithPanel } from '../../components/ui';
import { useDeleteProduct, useProduct, useSerials } from '../../hooks/use-shop';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';

const back = () => ({ to: '/products', label: t('Products') });

export default function ProductPage() {
  const { id } = useParams();
  const { data: product, isLoading, error, refetch } = useProduct(id);

  if (product) return <ProductView key={product.id} product={product} />;
  // Codes for "no such row" and "this is not an id"; the demo only has the sentence.
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  const missing = code === 'PGRST116' || code === '22P02' || message === 'Not found';
  return (
    <Page>
      <PageHeader title={t('Product')} back={back()} />
      {isLoading ? (
        <>
          <Skeleton className="h-28" />
          <Skeleton className="h-96" />
        </>
      ) : missing ? (
        <Message tone="error">{t('This product no longer exists. Go back to your products.')}</Message>
      ) : (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the product. Check your connection.")}
          <Button variant="secondary" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      )}
    </Page>
  );
}

function ProductView({ product }: { product: Product }) {
  const justAdded = Boolean((useLocation().state as { added?: boolean } | null)?.added);
  const [message, setMessage] = useState(justAdded ? t('{name} is in your products', { name: product.name }) : '');
  const [editing, setEditing] = useState(false);

  const about = [product.category, product.brand, product.unit && t('sold by the {unit}', { unit: product.unit.toLowerCase() })].filter(Boolean).join(', ');

  if (editing) {
    return (
      <Page>
        <PageHeader title={product.name} back={back()} />
        <ProductForm
          product={product}
          onSaved={() => {
            setMessage(t('The changes are saved'));
            setEditing(false);
          }}
          actions={
            <>
              <Button variant="secondary" onClick={() => setEditing(false)}>
                {t('Cancel')}
              </Button>
              <DeleteProduct id={product.id} />
            </>
          }
        />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title={product.name} subtitle={about} back={back()}>
        <Button
          variant="secondary"
          onClick={() => {
            setMessage('');
            setEditing(true);
          }}
        >
          {t('Edit')}
        </Button>
        <ButtonLink variant="secondary" to="/products/new" state={{ copy: product.id }}>
          {t('Copy')}
        </ButtonLink>
      </PageHeader>
      {message && <Message tone="success">{message}</Message>}
      <div className="flex flex-wrap items-start gap-6">
        {product.photo && <img src={product.photo} alt="" className="size-[120px] border object-cover" />}
        <div className="min-w-0 flex-[1_1_300px]">
          <ProductFacts product={product} />
        </div>
      </div>
      <WithPanel panelLabel={t('Stock')} panel={<StockPanel product={product} />}>
        <StockHistory productId={product.id} />
        {product.has_serials && <SerialNumbers productId={product.id} />}
      </WithPanel>
    </Page>
  );
}

/** The numbers of the pieces that can still be sold. */
function SerialNumbers({ productId }: { productId: string }) {
  const { data: serials, isError } = useSerials(productId);
  return (
    <Section title={t('Serial numbers in stock')}>
      {isError ? (
        <Message tone="error">{t("Couldn't load the serial numbers. Check your connection.")}</Message>
      ) : !serials ? (
        <Skeleton className="h-24" />
      ) : serials.length === 0 ? (
        <p className="text-text-tertiary">{t('No serial number yet. They are added in Restock, when the pieces arrive.')}</p>
      ) : (
        <ul className="grid max-h-96 grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-x-6 overflow-y-auto border p-4">
          {serials.map((serial) => (
            <li key={serial.id} className="break-all py-1 font-mono text-sm">
              {serial.serial}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function DeleteProduct({ id }: { id: string }) {
  const navigate = useNavigate();
  const remove = useDeleteProduct();
  return (
    <div className="flex flex-col gap-2 border-t pt-5">
      <ConfirmButton
        label={t('Delete this product')}
        disabled={remove.isPending}
        onConfirm={() => remove.mutate(id, { onSuccess: () => navigate('/products', { replace: true }) })}
      />
      <p className="type-small text-text-tertiary">{t('Its stock history is deleted too. Your past documents keep their lines.')}</p>
      {remove.isError && <Message tone="error">{errorText(remove.error)}</Message>}
    </div>
  );
}

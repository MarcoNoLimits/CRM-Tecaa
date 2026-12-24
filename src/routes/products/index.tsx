import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, ScanBarcode } from 'lucide-react';
import { productSearch } from '../../components/products/search';
import { Scanner } from '../../components/shop/scanner';
import { StockTag } from '../../components/shop/status';
import { Button, ButtonLink, EmptyState, Field, Input, Message, Page, PageHeader, Skeleton, TableBox } from '../../components/ui';
import { usePhone } from '../../hooks/use-phone';
import { useProducts } from '../../hooks/use-shop';
import { quantity } from '../../lib/documents';
import { amount, currencySymbol, formatNumber } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Product } from '../../types/schema';

/** Rows drawn at once: a shop can have thousands of products. */
const PAGE = 100;

export default function ProductsPage() {
  const navigate = useNavigate();
  const { data: products, isError, refetch } = useProducts();
  const [typed, setTyped] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [scanning, setScanning] = useState(false);

  const search = useMemo(() => productSearch(products ?? []), [products]);
  const found = useMemo(() => search(typed), [search, typed]);

  // A code the shop knows opens its product; a new one starts a product.
  const openCode = (code: string) => {
    const known = products?.find((product) => product.barcode === code);
    navigate(known ? `/products/${known.id}` : `/products/new?barcode=${encodeURIComponent(code)}`);
  };

  return (
    <Page>
      <PageHeader title={t('Products')}>
        <ButtonLink variant="secondary" to="/products/import">
          {t('Import a list')}
        </ButtonLink>
        <ButtonLink variant="secondary" to="/products/new">
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('Add by hand')}
        </ButtonLink>
        <Button disabled={!products} onClick={() => setScanning(true)}>
          <ScanBarcode size={20} strokeWidth={1.5} aria-hidden />
          {t('Scan to add')}
        </Button>
      </PageHeader>

      <Field label={t('Search for a product')} className="max-w-[440px]">
        <Input
          type="search"
          placeholder={t('Name, reference or barcode')}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setLimit(PAGE);
          }}
        />
      </Field>

      {products ? (
        found.length > 0 ? (
          <>
            <ProductTable products={found.slice(0, limit)} />
            {found.length > limit && (
              <div className="flex flex-wrap items-center gap-4">
                <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
                  {t('Show more')}
                </Button>
                <span className="type-small text-text-tertiary">
                  {t('{shown} of {total}', { shown: formatNumber(limit), total: formatNumber(found.length) })}
                </span>
              </div>
            )}
          </>
        ) : products.length > 0 ? (
          <EmptyState title={t('No product matches.')} description={t('Check the spelling, or search by reference or barcode.')} />
        ) : (
          <EmptyState title={t('No products yet.')} description={t('Add your first product to start selling.')} />
        )
      ) : isError ? (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the products. Check your connection.")}
          <Button variant="secondary" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      ) : (
        <Skeleton className="h-96" />
      )}

      {scanning && <Scanner onCode={openCode} onClose={() => setScanning(false)} />}
    </Page>
  );
}

/** On a phone the price and the quantity come right after the name, where they are seen without scrolling. */
const WIDE = [0, 1, 2, 3, 4, 5, 6];
const PHONE = [0, 4, 5, 6, 3, 1, 2];

function ProductTable({ products }: { products: Product[] }) {
  const phone = usePhone();
  const order = phone ? PHONE : WIDE;
  const headers = [
    <th key="name" scope="col" className="w-[24%] max-sm:w-[21%]">
      {t('Product')}
    </th>,
    <th key="reference" scope="col" className="w-[12%] max-sm:w-[13%]">
      {t('Reference')}
    </th>,
    <th key="barcode" scope="col" className="w-[16%] max-sm:w-[17%]">
      {t('Barcode')}
    </th>,
    <th key="type" scope="col" className="w-[13%] max-sm:w-[15%]">
      {t('Type')}
    </th>,
    <th key="price" scope="col" className="num w-[12%]">
      {t('Price, {currency}', { currency: currencySymbol() })}
    </th>,
    <th key="quantity" scope="col" className="num w-[10%]">
      {t('Quantity')}
    </th>,
    <th key="status" scope="col" className="w-[13%] max-sm:w-[12%]">
      {t('Status')}
    </th>,
  ];
  return (
    <TableBox label={t('Products')} minWidth={phone ? 750 : 820}>
      <table className="data-table table-fixed max-sm:[&_:is(td,th)]:px-2">
        <thead>
          <tr>{order.map((i) => headers[i])}</tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const stock = Number(product.stock);
            const cells = [
                <th key="name" scope="row">
                  <Link
                    to={`/products/${product.id}`}
                    className="-my-3 inline-block min-w-11 max-w-full break-words py-3 text-text-primary underline underline-offset-2 hover:text-accent"
                  >
                    {product.name}
                  </Link>
                </th>,
                <td key="reference" className="type-mono overflow-hidden text-ellipsis">{product.reference}</td>,
                <td key="barcode" className="type-mono overflow-hidden text-ellipsis">{product.barcode}</td>,
                <td key="type" className="break-words">{product.category}</td>,
                <td key="price" className="num type-mono">{amount(product.price)}</td>,
                <td key="quantity" className="num type-mono">{quantity(stock)}</td>,
                <td key="status">
                  <StockTag product={{ stock, low_stock: Number(product.low_stock) }} />
                </td>,
            ];
            return <tr key={product.id}>{order.map((i) => cells[i])}</tr>;
          })}
        </tbody>
      </table>
    </TableBox>
  );
}

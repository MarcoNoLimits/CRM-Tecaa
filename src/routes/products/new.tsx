import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { copyOf, emptyDraft } from '../../components/products/draft';
import { ProductForm } from '../../components/products/product-form';
import { Page, PageHeader, Skeleton } from '../../components/ui';
import { useProduct } from '../../hooks/use-shop';
import { t } from '../../lib/i18n';

/** `?barcode=` fills the code. The "Copier" button of a product passes its id in the router's state. */
export default function NewProductPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const barcode = params.get('barcode') ?? '';
  const copy = (useLocation().state as { copy?: string } | null)?.copy;
  const { data: source, isLoading } = useProduct(copy);

  return (
    <Page>
      <PageHeader title={t('Add a product')} back={{ to: '/products', label: t('Products') }} />
      {isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <ProductForm
          key={barcode}
          initial={source ? copyOf(source) : emptyDraft(barcode)}
          onSaved={(id) => navigate(`/products/${id}`, { state: { added: true } })}
        />
      )}
    </Page>
  );
}

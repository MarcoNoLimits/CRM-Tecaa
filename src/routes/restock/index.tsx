import { Deliveries } from '../../components/restock/deliveries';
import { RestockForm } from '../../components/restock/restock-form';
import { Button, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useProducts } from '../../hooks/use-shop';
import { t } from '../../lib/i18n';

export default function RestockPage() {
  const { data: products, isPending, isFetching, refetch } = useProducts();
  return (
    <Page>
      <PageHeader title={t('Stock arrived')} subtitle={t('Add what the supplier brought. The stock and the prices are updated together.')} />
      {products ? (
        <RestockForm products={products} refreshing={isFetching} />
      ) : isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <Message tone="error" className="flex flex-col items-start gap-3">
          {t("Couldn't load the products. Check your connection.")}
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      )}
      <Deliveries ready={!isPending} />
    </Page>
  );
}

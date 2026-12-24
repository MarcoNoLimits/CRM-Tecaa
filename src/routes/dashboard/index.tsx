import { Package, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Activity } from '../../components/dashboard/activity';
import { KeyFigures } from '../../components/dashboard/key-figures';
import { LatestSales, useLatestSales } from '../../components/dashboard/latest-sales';
import { Reorder } from '../../components/dashboard/reorder';
import { Unpaid } from '../../components/dashboard/unpaid';
import { ButtonLink, EmptyState, Page, PageHeader } from '../../components/ui';
import { useProducts } from '../../hooks/use-shop';
import { longDate } from '../../lib/dates';
import { t } from '../../lib/i18n';

export default function DashboardIndex() {
  const navigate = useNavigate();
  const { data: products } = useProducts();
  const { data: sales } = useLatestSales();
  const isNewShop = products?.length === 0 && sales?.length === 0;
  return (
    <Page>
      <PageHeader title={t('Today')} subtitle={longDate()}>
        <ButtonLink to="/till">
          <Plus size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
          {t('New sale')}
        </ButtonLink>
      </PageHeader>
      <KeyFigures />
      {isNewShop ? (
        <EmptyState
          icon={Package}
          title={t('Start by adding your products')}
          description={t('A name and a price are enough. Your sales, your unpaid invoices and what to reorder will then appear here.')}
          action={{ label: t('Add a product'), icon: Plus, onClick: () => navigate('/products/new') }}
        />
      ) : (
        <>
          <Activity />
          <div className="flex flex-wrap gap-x-10 gap-y-6 sm:gap-y-8">
            <Unpaid className="flex-[3_1_440px]" />
            <Reorder className="flex-[2_1_280px]" />
          </div>
          <LatestSales />
        </>
      )}
    </Page>
  );
}

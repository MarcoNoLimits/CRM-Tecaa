import { Plus } from 'lucide-react';
import { CustomerList } from '../../components/contacts/customer-list';
import { LoadError } from '../../components/contacts/load-error';
import { Button, EmptyState, Page, PageHeader, Skeleton } from '../../components/ui';
import { useCompanies } from '../../hooks/use-companies';
import { useDocuments } from '../../hooks/use-shop';
import { companyRows } from '../../lib/customers';
import { t } from '../../lib/i18n';
import { useUIStore } from '../../stores/ui-store';

export default function CompaniesPage() {
  const companies = useCompanies();
  const unpaid = useDocuments({ unpaid: true, limit: 1000 });
  const openDrawer = useUIStore((state) => state.openDrawer);
  const queries = [companies, unpaid];

  return (
    <Page>
      <PageHeader title={t('Companies')} subtitle={companies.data && t('{count} company|{count} companies', { count: companies.data.length })}>
        <Button onClick={() => openDrawer('company')}>
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('Add a company')}
        </Button>
      </PageHeader>
      <div className="flex flex-col gap-6">
        {companies.data && unpaid.data ? (
          companies.data.length ? (
            <CustomerList
              label={t('Companies')}
              column={t('Company')}
              searchLabel={t('Search companies…')}
              rows={companyRows(companies.data, unpaid.data)}
            />
          ) : (
            <EmptyState title={t('No companies yet')} description={t('Add a company to follow what it owes and who works there.')} />
          )
        ) : queries.some((query) => query.isError) ? (
          <LoadError
            text={t("Couldn't load the companies. Check your connection.")}
            onRetry={() => queries.filter((query) => query.isError).forEach((query) => query.refetch())}
          />
        ) : (
          <Skeleton className="h-96" />
        )}
      </div>
    </Page>
  );
}

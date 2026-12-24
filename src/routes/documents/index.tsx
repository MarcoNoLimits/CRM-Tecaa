import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { DocumentTable } from '../../components/documents/document-table';
import { FILTER_QUERIES, type Filter, readFilter } from '../../components/documents/document-view';
import { Button, ButtonLink, EmptyState, Field, Input, Message, Page, PageHeader, Segmented, Skeleton, StatRow } from '../../components/ui';
import { useDebounce } from '../../hooks/use-debounce';
import { useDebts, useDocuments } from '../../hooks/use-shop';
import { dayKey } from '../../lib/dates';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Debts } from '../../types/schema';

const PAGE = 50;

export default function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params.get('filter'));
  const [typed, setTyped] = useState('');
  const search = useDebounce(typed.trim(), 250);
  const [limit, setLimit] = useState(PAGE);
  const documents = useDocuments({ ...FILTER_QUERIES[filter], search, limit });
  const debts = useDebts(dayKey());

  return (
    <Page>
      <PageHeader title={t('Invoices')}>
        <ButtonLink to="/documents/new">
          <Plus size={20} strokeWidth={1.5} aria-hidden />
          {t('New document')}
        </ButtonLink>
      </PageHeader>

      {debts.data ? <DebtFigures debts={debts.data} /> : debts.isLoading && <Skeleton className="h-36" />}

      <div className="flex flex-wrap items-end gap-4">
        <Field label={t('Search for a document')} className="flex-[1_1_260px]">
          <Input
            type="search"
            placeholder={t('Number or customer')}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setLimit(PAGE);
            }}
          />
        </Field>
        <Segmented<Filter>
          label={t('Show')}
          className="flex-[1_1_min(700px,100%)]"
          value={filter}
          onChange={(next) => {
            setLimit(PAGE);
            setParams(next === 'all' ? {} : { filter: next }, { replace: true });
          }}
          options={[
            { value: 'all', label: t('All') },
            { value: 'unpaid', label: t('To collect') },
            { value: 'paid', label: t('Paid invoices') },
            { value: 'quotes', label: t('Quotes and orders') },
            { value: 'deliveries', label: t('Deliveries') },
            { value: 'credit_notes', label: t('Credit notes') },
          ]}
        />
      </div>

      {documents.isError || debts.isError ? (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the documents. Check your connection.")}
          <Button
            variant="secondary"
            onClick={() => {
              documents.refetch();
              debts.refetch();
            }}
          >
            {t('Try again')}
          </Button>
        </Message>
      ) : null}
      {documents.isLoading && <Skeleton className="h-96" />}
      {documents.data?.length === 0 && <NoDocuments filter={filter} searching={search !== ''} />}
      {documents.data && documents.data.length > 0 && (
        <div aria-busy={documents.isPlaceholderData} className="flex flex-col items-start gap-6">
          <div className="w-full">
            <DocumentTable documents={documents.data} />
          </div>
          {documents.data.length === limit && (
            <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
              {t('Show more')}
            </Button>
          )}
        </div>
      )}
    </Page>
  );
}

function DebtFigures({ debts }: { debts: Debts }) {
  const owed = Number(debts.owed);
  const late = Number(debts.late);
  const invoices = (count: number) => t('{count} invoice|{count} invoices', { count });
  return (
    <StatRow
      label={t('Key figures')}
      stats={[
        { label: t('To collect'), value: money(owed), detail: invoices(debts.invoices) },
        { label: t('Not due yet'), value: money(owed - late), detail: invoices(debts.invoices - debts.late_invoices) },
        { label: t('Overdue'), value: money(late), detail: invoices(debts.late_invoices), tone: late > 0 ? 'error' : undefined },
      ]}
    />
  );
}

function NoDocuments({ filter, searching }: { filter: Filter; searching: boolean }) {
  const navigate = useNavigate();
  if (searching) return <p role="status">{t('No results. Try another number or another name.')}</p>;
  if (filter === 'unpaid') return <p>{t('Nobody owes you money.')}</p>;
  if (filter !== 'all') return <p>{t('Nothing here yet.')}</p>;
  return (
    <EmptyState
      icon={FileText}
      title={t('No documents yet.')}
      description={t('Your sales, quotes and delivery notes will be listed here.')}
      action={{ label: t('Sell'), onClick: () => navigate('/till') }}
    />
  );
}

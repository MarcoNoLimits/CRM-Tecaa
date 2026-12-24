import { useNavigate } from 'react-router-dom';
import { isMissing } from '../../lib/customers';
import { t } from '../../lib/i18n';
import { EmptyState, Page, PageHeader, Skeleton } from '../ui';
import { LoadError } from './load-error';

interface RecordStateProps {
  query: { error: unknown; refetch: () => void };
  /** What to say when the record is not there, and the list to go back to. */
  missing: string;
  title: string;
  back: { to: string; label: string };
}

/** The page of a customer or company while it loads, when it fails, and when it does not exist. */
export function RecordState({ query, missing, title, back }: RecordStateProps) {
  const navigate = useNavigate();
  return (
    <Page>
      <PageHeader title={title} />
      {!query.error ? (
        <>
          <Skeleton className="h-32" />
          <Skeleton className="h-80" />
        </>
      ) : isMissing(query.error) ? (
        <EmptyState title={missing} description={t('It may have been deleted.')} action={{ label: back.label, onClick: () => navigate(back.to) }} />
      ) : (
        <LoadError text={t("Couldn't load this page. Check your connection.")} onRetry={query.refetch} />
      )}
    </Page>
  );
}

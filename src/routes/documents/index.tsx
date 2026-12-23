import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button, Skeleton } from '../../components/ui';
import { useDocuments } from '../../hooks/use-shop';
import { documentNumber, TYPE_NAMES } from '../../lib/documents';
import { format, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DocumentType, DocumentWithDetails } from '../../types/schema';

const PAGE = 50;
const FILTERS: Array<[key: string, label: string]> = [
  ['all', 'All'],
  ['unpaid', 'Still to pay'],
  ['invoice', 'Invoices'],
  ['quote', 'Quotes'],
  ['proforma', 'Proformas'],
  ['delivery_note', 'Delivery notes'],
  ['credit_note', 'Credit notes'],
];

export default function DocumentsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const show = params.get('show') ?? 'all';
  const [limit, setLimit] = useState(PAGE);
  const { data: documents, isLoading, isError } = useDocuments({
    unpaid: show === 'unpaid',
    type: show === 'all' || show === 'unpaid' ? undefined : (show as DocumentType),
    limit,
  });

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-[590] text-text-primary">{t('Documents')}</h1>
        <Button size="sm" onClick={() => navigate('/documents/new')}>
          <Plus size={16} className="mr-1.5" />
          {t('New document')}
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={show === key}
            onClick={() => {
              setLimit(PAGE);
              setParams(key === 'all' ? {} : { show: key });
            }}
            className={cn(
              'px-3.5 py-2 rounded-radius-full text-sm font-[510] whitespace-nowrap transition-colors',
              show === key ? 'bg-accent text-text-primary' : 'bg-bg-surface text-text-secondary hover:bg-bg-surface-2',
            )}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {isError ? (
        <p className="py-12 text-center text-sm text-error">{t("Couldn't load the documents. Check your connection.")}</p>
      ) : isLoading ? (
        <Skeleton className="h-64 rounded-radius-lg" />
      ) : !documents?.length ? (
        <p className="py-16 text-center text-sm text-text-tertiary">
          {show === 'unpaid' ? t('Nobody owes you money.') : t('Nothing here yet.')}
        </p>
      ) : (
        <ul className="bg-bg-panel border border-border-default rounded-radius-lg divide-y divide-border-subtle overflow-hidden">
          {documents.map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                onClick={() => navigate(`/documents/${doc.id}`)}
                className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-bg-hover transition-colors"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-[510] text-text-primary truncate">
                    {doc.customer_name ?? t('Shop sale')}
                  </span>
                  <span className="block text-xs text-text-tertiary truncate">
                    {t(TYPE_NAMES[doc.type])} {documentNumber(doc)} · {format(new Date(doc.created_at), 'MMM d')}
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span
                    className={cn(
                      'block text-sm font-[510] tabular-nums',
                      doc.status === 'cancelled' ? 'line-through text-text-tertiary' : 'text-text-primary',
                    )}
                  >
                    {doc.type !== 'delivery_note' && money(doc.total)}
                  </span>
                  <DocumentState doc={doc} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {documents && documents.length === limit && (
        <div className="text-center">
          <Button variant="secondary" size="sm" onClick={() => setLimit(limit + PAGE)}>
            {t('Show more')}
          </Button>
        </div>
      )}
    </div>
  );
}

function DocumentState({ doc }: { doc: DocumentWithDetails }) {
  if (doc.status === 'cancelled') return <span className="text-xs text-text-tertiary">{t('Cancelled')}</span>;
  if (doc.status === 'invoiced') return <span className="text-xs text-success">{t('Invoiced')}</span>;
  if (doc.owed > 0)
    return <span className="text-xs text-warning tabular-nums">{t('{amount} to pay', { amount: money(doc.owed) })}</span>;
  if (doc.type === 'invoice') return <span className="text-xs text-success">{t('Paid')}</span>;
  return null;
}

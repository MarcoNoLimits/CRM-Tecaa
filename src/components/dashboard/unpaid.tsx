import { Link } from 'react-router-dom';
import { useDebts, useDocuments } from '../../hooks/use-shop';
import { dayKey, daysLate } from '../../lib/dates';
import { formatNumber } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { Debts, DocumentWithDetails } from '../../types/schema';
import { RemindButton } from '../shop/remind-button';
import { dueStatus } from '../shop/status';
import { PersonBadge, Section, Skeleton } from '../ui';
import { LoadError } from './load-error';

const SHOWN = 5;
type Debtor = Debts['customers'][number];

/** The same grouping as the `debts` function: by contact, else by company, else by name. */
const owes = (debtor: Debtor, doc: DocumentWithDetails) =>
  debtor.contact_id
    ? doc.contact_id === debtor.contact_id
    : !doc.contact_id &&
      (debtor.company_id ? doc.company_id === debtor.company_id : !doc.company_id && doc.customer_name === debtor.name);

const dueColor = (dueDate: string | null) => {
  const late = dueDate ? daysLate(dueDate) : Number.NEGATIVE_INFINITY;
  return late > 0 ? 'text-error' : late >= -1 ? 'text-warning' : 'text-text-tertiary';
};

/** Who owes money, most urgent first, with a reminder one tap away. */
export function Unpaid({ className }: { className?: string }) {
  const debts = useDebts(dayKey());
  // The debts say who owes; the invoices give the phone number and what the reminder is about.
  const invoices = useDocuments({ unpaid: true, limit: 1000 });
  const customers = debts.data?.customers ?? [];
  const failed = debts.isError ? debts : invoices.isError ? invoices : null;
  return (
    <Section title={t('Waiting for payment')} className={className}>
      {failed && (
        <LoadError onRetry={failed.refetch}>{t("Couldn't load the documents. Check your connection.")}</LoadError>
      )}
      {debts.isPending && <Skeleton className="h-52" />}
      {debts.data && customers.length === 0 && <p className="text-text-tertiary">{t('Nobody owes you money.')}</p>}
      {customers.length > 0 && (
        <ul>
          {customers.slice(0, SHOWN).map((debtor) => (
            <DebtorRow
              key={debtor.contact_id ?? debtor.company_id ?? debtor.name}
              debtor={debtor}
              invoices={invoices.data?.filter((doc) => owes(debtor, doc))}
              isLoading={invoices.isPending}
            />
          ))}
        </ul>
      )}
      {customers.length > SHOWN && (
        <Link to="/documents?filter=unpaid" className="link -my-2.5 self-start py-2.5">
          {t('See all unpaid invoices')}
        </Link>
      )}
    </Section>
  );
}

function DebtorRow({ debtor, invoices, isLoading }: { debtor: Debtor; invoices?: DocumentWithDetails[]; isLoading: boolean }) {
  const name = debtor.name ?? t('No name');
  const page = debtor.contact_id ? `/contacts/${debtor.contact_id}` : debtor.company_id ? `/companies/${debtor.company_id}` : null;
  const phone = invoices?.map((doc) => doc.contacts?.phone ?? doc.companies?.phone).find(Boolean);
  const who = (
    <>
      <span className="block break-words font-semibold">{name}</span>
      <span className={cn('type-small block', dueColor(debtor.due_date))}>{dueStatus(debtor.due_date).text}</span>
    </>
  );
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t py-3">
      <PersonBadge name={name} />
      {page ? (
        <Link to={page} className="min-w-0 flex-[1_1_140px] text-text-primary hover:underline">
          {who}
        </Link>
      ) : (
        <div className="min-w-0 flex-[1_1_140px]">{who}</div>
      )}
      <span className="type-mono">{formatNumber(Number(debtor.owed), 2)}</span>
      {invoices && invoices.length > 0 ? (
        <RemindButton
          className="w-full sm:w-40"
          documentIds={invoices.map((doc) => doc.id)}
          name={name}
          phone={phone}
          owed={Number(debtor.owed)}
        />
      ) : (
        isLoading && <Skeleton className="h-11 w-full sm:w-40" />
      )}
    </li>
  );
}

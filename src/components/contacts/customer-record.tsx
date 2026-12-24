import { useDocuments } from '../../hooks/use-shop';
import type { CustomerLink } from '../../hooks/use-customer-links';
import { debtOf, purchases, type Terms } from '../../lib/customers';
import { shortDate } from '../../lib/dates';
import { whatsappLink } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DocumentWithDetails } from '../../types/schema';
import { CustomerDocuments, CustomerProducts } from '../shop/customer-purchases';
import { RemindButton } from '../shop/remind-button';
import { Button, ButtonLink, ConfirmButton, Message, Skeleton, WithPanel } from '../ui';
import { CreditTerms } from './credit-terms';
import { CustomerFollowUp } from './customer-follow-up';
import { DebtTag } from './customer-list';
import { LoadError } from './load-error';

/** The most Supabase gives at once, and more than a shop issues to one customer. */
const MOST_DOCUMENTS = 1000;

interface CustomerRecordProps {
  link: CustomerLink;
  name: string;
  phone: string | null;
  terms: Terms;
  /** Lines shown beside the phone number. Empty ones are left out. */
  facts: Array<[label: string, value: React.ReactNode]>;
  onEdit: () => void;
  onSaveTerms: (terms: Terms) => Promise<unknown>;
  remove: { mutate: (id: string) => void; isPending: boolean; isError: boolean };
  /** The people of a company. */
  children?: React.ReactNode;
}

/** A person's or a company's page: what they owe, their terms, what they bought and what was said. */
export function CustomerRecord({ link, name, phone, terms, facts, onEdit, onSaveTerms, remove, children }: CustomerRecordProps) {
  const isCompany = link.column === 'company_id';
  const query = useDocuments({ [isCompany ? 'companyId' : 'contactId']: link.id, limit: MOST_DOCUMENTS });
  // While another customer's documents load, useDocuments still gives the previous ones.
  const documents = query.isPlaceholderData ? undefined : query.data;
  const bought = documents && purchases(documents);

  return (
    <>
      <dl className="flex flex-wrap gap-x-8 gap-y-5 border p-4 sm:p-5">
        {/* On a narrow screen the account panel is at the bottom, so the debt is also said here. */}
        {documents && (
          <Fact label={t('Owes')} className="xl:hidden">
            {money(debtOf(documents).owed)}
          </Fact>
        )}
        <Fact label={t('Phone')}>
          {phone ?? t('No number')}
          <div className="flex flex-wrap gap-x-3 font-normal">
            {phone ? (
              <>
                <ButtonLink variant="ghost" className="px-0" to={whatsappLink(phone, '')} target="_blank" rel="noreferrer">
                  {t('Write on WhatsApp')}
                </ButtonLink>
                <ButtonLink variant="ghost" className="px-0" to={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                  {t('Call them')}
                </ButtonLink>
              </>
            ) : (
              <Button variant="ghost" className="px-0" onClick={onEdit}>
                {t('Add a number')}
              </Button>
            )}
          </div>
        </Fact>
        {facts.map(([label, value]) => value && <Fact key={label} label={label}>{value}</Fact>)}
        {documents && bought && (
          <Fact label={t('Total bought')}>
            {documents.length < MOST_DOCUMENTS ? money(bought.total) : t('More than {amount}', { amount: money(bought.total) })}
            <div className="type-small text-text-tertiary">{t('{count} invoice|{count} invoices', { count: bought.count })}</div>
          </Fact>
        )}
      </dl>
      <WithPanel
        panelLabel={t('Account')}
        panel={
          <>
            {documents ? <Debt documents={documents} name={name} phone={phone} /> : !query.isError && <Skeleton className="h-24" />}
            <div className="border-t pt-5">
              <CreditTerms terms={terms} onSave={onSaveTerms} />
            </div>
            <div className="flex flex-col gap-3 border-t pt-5">
              {remove.isError && <Message tone="error">{t("Couldn't delete. Try again.")}</Message>}
              <ConfirmButton
                label={isCompany ? t('Delete the company') : t('Delete the customer')}
                disabled={remove.isPending}
                onConfirm={() => remove.mutate(link.id)}
              />
              <p className="type-small text-text-tertiary">{t('The documents keep the name. The notes are deleted.')}</p>
            </div>
          </>
        }
      >
        <div className="flex flex-col gap-10">
          {documents && bought ? (
            <>
              <CustomerDocuments
                documents={documents}
                withName={isCompany}
                invoiceAt={`/documents/new?type=grouped&${isCompany ? 'company' : 'contact'}=${link.id}`}
              />
              <CustomerProducts products={bought.products} />
            </>
          ) : query.isError ? (
            <LoadError text={t("Couldn't load the documents. Check your connection.")} onRetry={query.refetch} />
          ) : (
            <Skeleton className="h-64" />
          )}
          {children}
          <CustomerFollowUp link={link} />
        </div>
      </WithPanel>
    </>
  );
}

function Fact({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    // As wide as its text, so an e-mail address takes a row of its own before it is broken.
    <div className={cn('min-w-[min(130px,100%)] max-w-full flex-auto', className)}>
      <dt className="type-small text-text-tertiary">{label}</dt>
      <dd className="type-label [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Debt({ documents, name, phone }: { documents: DocumentWithDetails[]; name: string; phone: string | null }) {
  const { unpaid, owed, dueDate } = debtOf(documents);
  const lastReminder = unpaid.flatMap((doc) => doc.reminders.map((reminder) => reminder.created_at)).sort().pop();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-1">
        <span>{t('Owes')}</span>
        <span className="type-amount">{money(owed)}</span>
        <DebtTag owed={owed} dueDate={dueDate} />
      </div>
      {owed > 0 && (
        <>
          <RemindButton
            className="text-base"
            label={t('Remind on WhatsApp')}
            documentIds={unpaid.map((doc) => doc.id)}
            name={name}
            phone={phone}
            owed={owed}
          />
          {lastReminder && <p className="type-small text-text-tertiary">{t('Last reminder: {date}', { date: shortDate(lastReminder) })}</p>}
        </>
      )}
    </div>
  );
}

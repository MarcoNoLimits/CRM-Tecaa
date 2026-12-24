import { AddCustomer, ADD_CUSTOMER_FIELD } from '../../components/contacts/add-customer';
import { CustomerList } from '../../components/contacts/customer-list';
import { LoadError } from '../../components/contacts/load-error';
import { Button, EmptyState, Page, PageHeader, Skeleton, StatRow } from '../../components/ui';
import { useCompanies } from '../../hooks/use-companies';
import { useContacts } from '../../hooks/use-contacts';
import { useDebts } from '../../hooks/use-shop';
import { customerRows } from '../../lib/customers';
import { dayKey } from '../../lib/dates';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Debts } from '../../types/schema';

export default function ContactsPage() {
  const contacts = useContacts();
  const companies = useCompanies();
  const debts = useDebts(dayKey());
  const queries = [contacts, companies, debts];
  const ready = contacts.data && companies.data && debts.data;

  return (
    <Page>
      <PageHeader title={t('Customers')} subtitle={contacts.data && t('{count} customer|{count} customers', { count: contacts.data.length })}>
        {/* Below this width the form sits under the table. */}
        <Button variant="secondary" className="min-[1100px]:hidden" onClick={() => document.getElementById(ADD_CUSTOMER_FIELD)?.focus()}>
          {t('Add a customer')}
        </Button>
      </PageHeader>
      {debts.data && <DebtStats debts={debts.data} />}
      {/* As WithPanel, with the narrower panel of the drawing: the table needs the room. */}
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_min(480px,100%)] flex-col gap-6">
          {ready ? (
            contacts.data.length || debts.data.customers.length ? (
              <CustomerList
                label={t('Customers')}
                column={t('Customer')}
                searchLabel={t('Search customers…')}
                rows={customerRows(contacts.data, companies.data, debts.data)}
              />
            ) : (
              <EmptyState title={t('No customers yet')} description={t('Add a first customer to sell on credit and send receipts on WhatsApp.')} />
            )
          ) : queries.some((query) => query.isError) ? (
            <LoadError
              text={t("Couldn't load the customers. Check your connection.")}
              onRetry={() => queries.filter((query) => query.isError).forEach((query) => query.refetch())}
            />
          ) : (
            <Skeleton className="h-96" />
          )}
        </div>
        <aside aria-label={t('Add a customer')} className="min-w-0 flex-[1_1_min(264px,100%)] border p-4 sm:p-6">
          <AddCustomer />
        </aside>
      </div>
    </Page>
  );
}

function DebtStats({ debts }: { debts: Debts }) {
  const owed = Number(debts.owed);
  const late = Number(debts.late);
  const customers = (count: number) => t('{count} customer|{count} customers', { count });
  return (
    <StatRow
      label={t('Key figures')}
      stats={[
        { label: t('They owe you'), value: money(owed), detail: customers(debts.customers.length) },
        {
          label: t('Not due yet'),
          value: money(owed - late),
          detail: customers(debts.customers.filter((customer) => Number(customer.owed) > Number(customer.late)).length),
        },
        {
          label: t('Overdue'),
          value: money(late),
          detail: customers(debts.customers.filter((customer) => Number(customer.late) > 0).length),
          tone: late > 0 ? 'error' : undefined,
        },
      ]}
    />
  );
}

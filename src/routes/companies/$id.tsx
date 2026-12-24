import { Link, useNavigate, useParams } from 'react-router-dom';
import { CustomerRecord } from '../../components/contacts/customer-record';
import { LoadError } from '../../components/contacts/load-error';
import { RecordState } from '../../components/contacts/record-state';
import { ShowMore } from '../../components/contacts/show-more';
import { Button, ButtonLink, Page, PageHeader, PersonBadge, Section, Skeleton } from '../../components/ui';
import { useCompany, useDeleteCompany, useUpdateCompany } from '../../hooks/use-companies';
import { useCompanyPeople } from '../../hooks/use-customer-links';
import { shortDate } from '../../lib/dates';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { useUIStore } from '../../stores/ui-store';

export default function CompanyPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const openDrawer = useUIStore((state) => state.openDrawer);
  const query = useCompany(id);
  const update = useUpdateCompany();
  const remove = useDeleteCompany(() => navigate('/companies'));
  const company = query.data;

  if (!company) return <RecordState query={query} title={t('Company')} missing={t('Company not found.')} back={{ to: '/companies', label: t('All companies') }} />;

  return (
    <Page>
      <PageHeader title={company.name} back={{ to: '/companies', label: t('Companies') }}>
        <Button variant="secondary" onClick={() => openDrawer('company', id)}>
          {t('Edit')}
        </Button>
        <ButtonLink variant="secondary" to={`/documents/new?company=${id}`}>
          {t('New document')}
        </ButtonLink>
        <ButtonLink to={`/documents/new?type=paid&company=${id}`}>{t('New sale')}</ButtonLink>
      </PageHeader>
      <CustomerRecord
        key={id}
        link={{ column: 'company_id', id }}
        name={company.name}
        phone={company.phone}
        terms={company}
        facts={[
          [t('Industry'), company.industry && t(company.industry)],
          [t('Website'), company.website?.replace(/^https?:\/\//, '')],
          [t('Customer since'), shortDate(company.created_at)],
        ]}
        onEdit={() => openDrawer('company', id)}
        onSaveTerms={(terms) => update.mutateAsync({ id, ...terms })}
        remove={remove}
      >
        <People companyId={id} />
      </CustomerRecord>
    </Page>
  );
}

function People({ companyId }: { companyId: string }) {
  const people = useCompanyPeople(companyId);
  return (
    <Section title={t('People')}>
      {people.data ? (
        people.data.length === 0 ? (
          <p>{t('Nobody yet. Open a customer, press Edit and choose this company.')}</p>
        ) : (
          <ShowMore items={people.data} step={8}>
            {(shown) => (
              <ul className="border-t">
                {shown.map((person) => (
                  <li key={person.id} className="border-b">
                    <Link
                      to={`/contacts/${person.id}`}
                      className="flex min-h-16 items-center gap-3 py-3 text-text-primary no-underline hover:bg-bg-hover hover:text-text-primary"
                    >
                      <PersonBadge name={fullName(person)} />
                      <span className="min-w-0">
                        <span className="type-label block [overflow-wrap:anywhere]">{fullName(person)}</span>
                        <span className="type-small block text-text-tertiary">{person.phone}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </ShowMore>
        )
      ) : people.isError ? (
        <LoadError text={t("Couldn't load the people. Check your connection.")} onRetry={people.refetch} />
      ) : (
        <Skeleton className="h-32" />
      )}
    </Section>
  );
}

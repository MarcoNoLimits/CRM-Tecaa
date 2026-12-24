import { Link, useNavigate, useParams } from 'react-router-dom';
import { CustomerRecord } from '../../components/contacts/customer-record';
import { RecordState } from '../../components/contacts/record-state';
import { Button, ButtonLink, Page, PageHeader } from '../../components/ui';
import { useContact, useDeleteContact, useUpdateContact } from '../../hooks/use-contacts';
import { shortDate } from '../../lib/dates';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { useUIStore } from '../../stores/ui-store';

export default function ContactPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const openDrawer = useUIStore((state) => state.openDrawer);
  const query = useContact(id);
  const update = useUpdateContact();
  const remove = useDeleteContact(() => navigate('/contacts'));
  const contact = query.data;

  if (!contact) return <RecordState query={query} title={t('Customer')} missing={t('Customer not found.')} back={{ to: '/contacts', label: t('All customers') }} />;

  return (
    <Page>
      <PageHeader title={fullName(contact)} back={{ to: '/contacts', label: t('Customers') }}>
        <Button variant="secondary" onClick={() => openDrawer('contact', id)}>
          {t('Edit')}
        </Button>
        <ButtonLink variant="secondary" to={`/documents/new?contact=${id}`}>
          {t('New document')}
        </ButtonLink>
        <ButtonLink to={`/documents/new?type=paid&contact=${id}`}>{t('New sale')}</ButtonLink>
      </PageHeader>
      <CustomerRecord
        key={id}
        link={{ column: 'contact_id', id }}
        name={fullName(contact)}
        phone={contact.phone}
        terms={contact}
        facts={[
          [
            t('Company'),
            contact.companies && (
              <Link className="link -my-3 inline-block py-3" to={`/companies/${contact.companies.id}`}>
                {contact.companies.name}
              </Link>
            ),
          ],
          [t('Email'), contact.email],
          [t('Customer since'), shortDate(contact.created_at)],
        ]}
        onEdit={() => openDrawer('contact', id)}
        onSaveTerms={(terms) => update.mutateAsync({ id, ...terms })}
        remove={remove}
      />
    </Page>
  );
}

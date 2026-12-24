import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DocumentForm, type Start } from '../../components/new-document/document-form';
import type { Customer } from '../../components/shop/customer-picker';
import { Button, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { useDeal } from '../../hooks/use-deals';
import { useDocument, useOrg, useProducts } from '../../hooks/use-shop';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { kindFrom } from '../../lib/new-document';

const customerNamed = (contactId: string | null, companyId: string | null, names: Array<string | null | undefined>): Customer | null =>
  contactId || companyId ? { contactId, companyId, name: names.filter(Boolean).join(', ') } : null;

/**
 * ?type= chooses the document, ?source= makes it from another one and stays linked to it, ?copy= only takes
 * the lines, ?deal= starts from a lead, ?contact= and ?company= choose the customer.
 */
export default function NewDocumentPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Each new document starts from an empty form with its own id.
  const [round, setRound] = useState(0);
  const kind = kindFrom(params.get('type'));

  const products = useProducts();
  const org = useOrg();
  const source = useDocument(params.get('source'));
  const copy = useDocument(params.get('copy'));
  const deal = useDeal(params.get('deal') ?? '');
  const contact = useContact(params.get('contact') ?? '');
  const company = useCompany(params.get('company') ?? '');

  const needed = [
    products,
    org,
    ...(params.get('source') ? [source] : []),
    ...(params.get('copy') ? [copy] : []),
    ...(params.get('deal') ? [deal] : []),
    ...(params.get('contact') ? [contact] : []),
    ...(params.get('company') ? [company] : []),
  ];
  const failed = needed.filter((query) => query.isError && !query.data);

  const start = (): Start => {
    const from = source.data ?? copy.data;
    const lead = deal.data;
    return {
      customer:
        customerNamed(contact.data?.id ?? null, company.data?.id ?? null, [company.data?.name, contact.data && fullName(contact.data)]) ??
        (from && customerNamed(from.contact_id, from.company_id, [from.customer_name])) ??
        (lead && customerNamed(lead.contact_id, lead.company_id, [lead.companies?.name, lead.contacts && fullName(lead.contacts)])) ??
        null,
      source: source.data ?? null,
      copy: copy.data ?? null,
      request: lead ? { name: lead.title, price: lead.value ? String(Number(lead.value)) : '' } : null,
      lead: lead ?? null,
      dealId: lead?.id ?? source.data?.deal_id ?? null,
    };
  };

  return (
    <Page>
      <PageHeader title={t('New document')} back={{ to: '/documents', label: t('Invoices') }} />
      {failed.length > 0 ? (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't prepare the document. Check your connection.")}
          <Button variant="secondary" onClick={() => failed.forEach((query) => query.refetch())}>
            {t('Try again')}
          </Button>
        </Message>
      ) : needed.every((query) => query.data) ? (
        <DocumentForm
          key={[round, ...['source', 'copy', 'deal', 'contact', 'company'].map((name) => params.get(name))].join()}
          kind={kind}
          onKind={(type) => {
            params.set('type', type);
            setParams(params, { replace: true });
          }}
          start={start()}
          products={products.data!}
          org={org.data!}
          onAgain={() => {
            setRound(round + 1);
            navigate(`/documents/new?type=${kind}`);
          }}
        />
      ) : (
        <>
          <Skeleton className="h-12" />
          <div className="flex flex-wrap gap-6">
            <Skeleton className="h-64 flex-[999_1_min(480px,100%)]" />
            <Skeleton className="h-96 flex-[1_1_min(320px,100%)]" />
          </div>
        </>
      )}
    </Page>
  );
}

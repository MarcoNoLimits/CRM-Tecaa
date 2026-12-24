import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DocumentForm, type Start } from '../../components/new-document/document-form';
import { type Customer, fromContact } from '../../components/shop/customer-picker';
import { Button, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useCompany } from '../../hooks/use-companies';
import { useContact } from '../../hooks/use-contacts';
import { useDeal } from '../../hooks/use-deals';
import { useDocument, useLeftOn, useOrg, useProducts } from '../../hooks/use-shop';
import { t } from '../../lib/i18n';
import { kindFrom, leftType } from '../../lib/new-document';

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
  // The person of a lead is read too: it says which company they buy for.
  const contactId = params.get('contact') ?? deal.data?.contact_id ?? null;
  const contact = useContact(contactId ?? '');
  const company = useCompany(params.get('company') ?? '');

  // An order may already be partly delivered or invoiced: what remains depends on the document being made.
  const remaining = leftType(kind);
  const left = useLeftOn(params.get('source') && remaining ? [params.get('source')!] : [], remaining ?? 'invoice');

  const needed = [
    products,
    org,
    ...(params.get('source') ? [source] : []),
    ...(params.get('source') && remaining ? [left] : []),
    ...(params.get('copy') ? [copy] : []),
    ...(params.get('deal') ? [deal] : []),
    ...(contactId ? [contact] : []),
    ...(params.get('company') ? [company] : []),
  ];
  const failed = needed.filter((query) => query.isError && !query.data);

  const start = (): Start => {
    const from = source.data ?? copy.data;
    const lead = deal.data;
    return {
      customer:
        (params.get('contact') && contact.data ? fromContact(contact.data) : null) ??
        customerNamed(null, company.data?.id ?? null, [company.data?.name]) ??
        (from && customerNamed(from.contact_id, from.company_id, [from.customer_name])) ??
        (contact.data ? fromContact(contact.data) : null) ??
        (lead && customerNamed(null, lead.company_id, [lead.companies?.name])) ??
        null,
      source: source.data ?? null,
      left: (remaining && left.data) ?? null,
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
          key={[round, params.get('source') && remaining, ...['source', 'copy', 'deal', 'contact', 'company'].map((name) => params.get(name))].join()}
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

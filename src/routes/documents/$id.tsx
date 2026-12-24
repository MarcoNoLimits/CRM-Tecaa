import { useParams } from 'react-router-dom';
import { CreditNoteDrawer } from '../../components/documents/credit-note-drawer';
import { DocumentHistory } from '../../components/documents/document-history';
import { DocumentPanel } from '../../components/documents/document-panel';
import { DocumentSheet } from '../../components/documents/document-sheet';
import { DocumentActions } from '../../components/shop/document-actions';
import { Receipt } from '../../components/shop/receipt';
import { Button, ButtonLink, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { useDocument } from '../../hooks/use-shop';
import { documentName } from '../../lib/documents';
import { t } from '../../lib/i18n';

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const { data: doc, isError, error, refetch } = useDocument(id);
  const back = { to: '/documents', label: t('Invoices') };

  if (!doc) {
    // PGRST116 is Supabase's answer when no row has this id, 22P02 when it isn't an id at all, 'Not found' the demo's.
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    const missing = code === 'PGRST116' || code === '22P02' || message === 'Not found';
    return (
      <Page>
        <PageHeader title={missing ? t('Document not found.') : isError ? t('Document') : t('Loading…')} back={back} />
        {!isError && <Skeleton className="h-96" />}
        {isError && !missing && (
          <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
            {t("Couldn't load the documents. Check your connection.")}
            <Button variant="secondary" onClick={() => refetch()}>
              {t('Try again')}
            </Button>
          </Message>
        )}
      </Page>
    );
  }

  return (
    <>
      <Page className="print:hidden">
        <PageHeader title={documentName(doc)} back={back}>
          <DocumentActions doc={doc} quiet />
          {doc.type !== 'credit_note' && (
            <ButtonLink variant="secondary" to={`/documents/new?type=${doc.type}&copy=${doc.id}`}>
              {t('Copy')}
            </ButtonLink>
          )}
          {doc.type === 'invoice' && doc.status === 'issued' && <CreditNoteDrawer invoice={doc} />}
        </PageHeader>
        <div className="flex flex-wrap items-start gap-6 sm:gap-10">
          <div className="min-w-0 flex-[999_1_min(480px,100%)]">
            <DocumentSheet doc={doc} />
          </div>
          <aside aria-label={t('Follow-up')} className="flex min-w-0 flex-[1_1_min(320px,100%)] flex-col gap-6">
            <DocumentPanel doc={doc} />
            <DocumentHistory key={doc.id} doc={doc} />
          </aside>
        </div>
      </Page>
      <div className="hidden print:block">
        <Receipt doc={doc} />
      </div>
    </>
  );
}

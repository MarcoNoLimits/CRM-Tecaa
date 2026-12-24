import { Link } from 'react-router-dom';
import { usePhone } from '../../hooks/use-phone';
import { shortDate } from '../../lib/dates';
import { documentNumber } from '../../lib/documents';
import { currencySymbol } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails } from '../../types/schema';
import { RemindButton } from '../shop/remind-button';
import { DocumentStatus } from '../shop/status';
import { ButtonLink, TableBox } from '../ui';
import { canInvoice, kindName, signedNumber } from './document-view';
import { useDocumentNumbers } from './use-document-numbers';

/** On a phone the amount and the status come right after the number, where they are seen without scrolling. */
const WIDE = [0, 1, 2, 3, 4, 5];
const PHONE = [0, 4, 3, 1, 2, 5];

export function DocumentTable({ documents }: { documents: DocumentWithDetails[] }) {
  const cancelled = documents.flatMap((doc) => (doc.type === 'credit_note' && doc.source_id ? [doc.source_id] : []));
  const { data: sources } = useDocumentNumbers(cancelled);
  const phone = usePhone();
  const order = phone ? PHONE : WIDE;
  const headers = [
    <th key="document" scope="col" className="w-[21%] max-sm:w-[15%]">{t('Document')}</th>,
    <th key="customer" scope="col" className="w-[21%]">{t('Customer')}</th>,
    <th key="date" scope="col" className="w-[11%]">{t('Date')}</th>,
    <th key="status" scope="col" className="w-[17%] max-sm:w-[22%]">{t('Status')}</th>,
    <th key="amount" scope="col" className="num w-[12%] max-sm:w-[11%]">{currencySymbol()}</th>,
    <th key="next" scope="col" className="w-[18%]">{t('To do')}</th>,
  ];
  return (
    <TableBox label={t('Documents')} minWidth={phone ? 740 : 860}>
      <table className="data-table max-sm:[&_:is(td,th)]:px-2">
        <thead>
          <tr>{order.map((i) => headers[i])}</tr>
        </thead>
        <tbody>
          {documents.map((doc) => {
            const cells = [
              <th key="document" scope="row">
                <Link to={`/documents/${doc.id}`} className="group -my-1 block py-1">
                  <span className="type-mono underline underline-offset-2 group-hover:text-accent">{documentNumber(doc)}</span>
                  <span className="type-small block text-text-tertiary">
                    {kindName(doc, doc.source_id ? sources?.get(doc.source_id) : undefined)}
                  </span>
                </Link>
              </th>,
              <td key="customer" className="break-words">{doc.customer_name ?? t('Walk-in customer')}</td>,
              <td key="date" className="whitespace-nowrap">{shortDate(doc.created_at)}</td>,
              <td key="status">
                <DocumentStatus doc={doc} />
              </td>,
              <td key="amount" className="num type-mono">{signedNumber(doc)}</td>,
              <td key="next">
                <NextStep doc={doc} />
              </td>,
            ];
            return <tr key={doc.id}>{order.map((i) => cells[i])}</tr>;
          })}
        </tbody>
      </table>
    </TableBox>
  );
}

function NextStep({ doc }: { doc: DocumentWithDetails }) {
  if (doc.owed > 0) {
    return (
      <RemindButton
        documentIds={[doc.id]}
        name={doc.customer_name ?? ''}
        phone={doc.contacts?.phone ?? doc.companies?.phone}
        owed={Number(doc.owed)}
        className="w-full"
      />
    );
  }
  if (!canInvoice(doc)) return null;
  return (
    <ButtonLink
      variant="secondary"
      size="sm"
      className="w-full"
      to={`/documents/new?type=invoice&source=${doc.id}`}
      aria-label={`${t('Make invoice')} ${documentNumber(doc)}`}
    >
      {t('Make invoice')}
    </ButtonLink>
  );
}

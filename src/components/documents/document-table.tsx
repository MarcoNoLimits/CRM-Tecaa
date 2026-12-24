import { Link } from 'react-router-dom';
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

export function DocumentTable({ documents }: { documents: DocumentWithDetails[] }) {
  const cancelled = documents.flatMap((doc) => (doc.type === 'credit_note' && doc.source_id ? [doc.source_id] : []));
  const { data: sources } = useDocumentNumbers(cancelled);
  return (
    <TableBox label={t('Documents')} minWidth={860}>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col" className="w-[21%]">{t('Document')}</th>
            <th scope="col" className="w-[21%]">{t('Customer')}</th>
            <th scope="col" className="w-[11%]">{t('Date')}</th>
            <th scope="col" className="w-[17%]">{t('Status')}</th>
            <th scope="col" className="num w-[12%]">{currencySymbol()}</th>
            <th scope="col" className="w-[18%]">{t('To do')}</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => (
            <tr key={doc.id}>
              <th scope="row">
                <Link to={`/documents/${doc.id}`} className="group -my-1 block py-1">
                  <span className="type-mono underline underline-offset-2 group-hover:text-accent">{documentNumber(doc)}</span>
                  <span className="type-small block text-text-tertiary">
                    {kindName(doc, doc.source_id ? sources?.get(doc.source_id) : undefined)}
                  </span>
                </Link>
              </th>
              <td className="break-words">{doc.customer_name ?? t('Walk-in customer')}</td>
              <td className="whitespace-nowrap">{shortDate(doc.created_at)}</td>
              <td>
                <DocumentStatus doc={doc} />
              </td>
              <td className="num type-mono">{signedNumber(doc)}</td>
              <td>
                <NextStep doc={doc} />
              </td>
            </tr>
          ))}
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

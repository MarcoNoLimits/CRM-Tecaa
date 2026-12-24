import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { documentNumber, quantity } from '../../lib/documents';
import { amount, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails } from '../../types/schema';
import { DocumentActions } from '../shop/document-actions';
import { Button, ButtonLink, TableBox, WithPanel } from '../ui';

interface DoneProps {
  doc: DocumentWithDetails;
  /** "Facture prête" */
  ready: string;
  onAgain: () => void;
}

/** The document just made. It can no longer change, so its lines are only shown. */
export function Done({ doc, ready, onAgain }: DoneProps) {
  // On a phone the panel is below the lines: moving the focus to it also scrolls there.
  const block = useRef<HTMLDivElement>(null);
  useEffect(() => block.current?.focus(), []);
  return (
    <WithPanel
      panelLabel={ready}
      panel={
        <>
          <div
            ref={block}
            tabIndex={-1}
            className="flex flex-col gap-2 bg-accent-soft p-6 text-success outline-none"
          >
            <Check size={32} strokeWidth={1.5} aria-hidden />
            <p className="type-title">{money(doc.total)}</p>
            <p className="break-words">{doc.customer_name ? t('{ready} for {customer}', { ready, customer: doc.customer_name }) : ready}</p>
            <p className="type-mono">{documentNumber(doc)}</p>
          </div>
          <DocumentActions doc={doc}>
            <ButtonLink variant="secondary" to={`/documents/${doc.id}`}>
              {t('See the document')}
            </ButtonLink>
            <Button variant="secondary" onClick={onAgain}>
              {t('Create another document')}
            </Button>
          </DocumentActions>
        </>
      }
    >
      <TableBox label={t('Products and services')} minWidth={0}>
        <table className="data-table max-sm:[&_:is(td,th)]:px-2">
          <thead>
            <tr>
              <th scope="col">{t('Product')}</th>
              <th scope="col" className="num">{t('Quantity')}</th>
              <th scope="col" className="num">{t('Unit price')}</th>
              <th scope="col" className="num">{t('Total')}</th>
            </tr>
          </thead>
          <tbody>
            {doc.document_items.map((item) => (
              <tr key={item.id}>
                <th scope="row" className="[overflow-wrap:anywhere]">{item.name}</th>
                <td className="num type-mono">{quantity(Number(item.quantity))}</td>
                <td className="num type-mono">{amount(item.unit_price)}</td>
                <td className="num type-mono">{amount(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
    </WithPanel>
  );
}

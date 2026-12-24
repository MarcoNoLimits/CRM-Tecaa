import { useEffect, useRef, useState } from 'react';
import { Check, MessageSquare } from 'lucide-react';
import { documentNumber, documentText, quantity, whatsappLink } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { DocumentWithDetails, Org } from '../../types/schema';
import { Button, ButtonLink, TableBox, WithPanel } from '../ui';

interface DoneProps {
  doc: DocumentWithDetails;
  org: Org;
  /** "Facture prête" */
  ready: string;
  onAgain: () => void;
}

/** The document just made. It can no longer change, so its lines are only shown. */
export function Done({ doc, org, ready, onAgain }: DoneProps) {
  const [sent, setSent] = useState(false);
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
          <Button
            size="lg"
            onClick={() => {
              window.open(whatsappLink(doc.contacts?.phone ?? doc.companies?.phone, documentText(doc, org)), '_blank', 'noopener');
              setSent(true);
            }}
          >
            <MessageSquare size={20} strokeWidth={1.5} aria-hidden />
            {sent ? t('Sent') : t('Send on WhatsApp')}
          </Button>
          <ButtonLink variant="secondary" to={`/documents/${doc.id}`}>
            {t('See the document')}
          </ButtonLink>
          <Button variant="secondary" onClick={onAgain}>
            {t('Create another document')}
          </Button>
        </>
      }
    >
      <TableBox label={t('Products and services')} minWidth={480}>
        <table className="data-table">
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
                <th scope="row">{item.name}</th>
                <td className="num type-mono">{quantity(Number(item.quantity))}</td>
                <td className="num type-mono">{money(item.unit_price)}</td>
                <td className="num type-mono">{money(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
    </WithPanel>
  );
}

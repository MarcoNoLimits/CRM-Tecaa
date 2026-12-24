import { useEffect, useState } from 'react';
import { Download, MessageSquare, Printer } from 'lucide-react';
import { useDocument, useOrg } from '../../hooks/use-shop';
import { documentText, whatsappLink } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { documentPdf, downloadFile } from '../../lib/pdf';
import type { DocumentWithDetails } from '../../types/schema';
import { Button, DropdownMenuContent, DropdownMenuItem, DropdownMenuRoot, DropdownMenuTrigger } from '../ui';

const icon = { size: 20, strokeWidth: 1.5, className: 'shrink-0', 'aria-hidden': true } as const;

interface DocumentActionsProps {
  doc: DocumentWithDetails;
  /** Two white buttons, for a screen whose green button is something else. */
  quiet?: boolean;
}

/**
 * Send, save or print. Phones can hand the PDF straight to WhatsApp through the share sheet; computers
 * can't, so there the PDF downloads and WhatsApp opens with the text ready. Printing needs a <Receipt>
 * on the page: it is the only thing printed.
 */
export function DocumentActions({ doc, quiet = false }: DocumentActionsProps) {
  const { data: org } = useOrg();
  // A credit note names the invoice it cancels.
  const { data: source } = useDocument(doc.type === 'credit_note' ? doc.source_id : null);
  /** undefined while it is being made, null when it could not be made. */
  const [file, setFile] = useState<File | null | undefined>();
  const [sent, setSent] = useState(false);

  // Prepared ahead of time: browsers only allow sharing directly after a tap.
  useEffect(() => {
    if (!org) return;
    let current = true;
    setFile(undefined);
    setSent(false);
    documentPdf(doc, org, source).then(
      (pdf) => current && setFile(pdf),
      () => current && setFile(null),
    );
    return () => {
      current = false;
    };
  }, [doc, org, source]);

  const send = async () => {
    if (!org) return;
    const text = documentText(doc, org);
    const onPhone = window.matchMedia('(pointer: coarse)').matches;
    if (file && onPhone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
      } catch {
        // The person closed the share sheet.
        return;
      }
    } else {
      if (file) downloadFile(file);
      window.open(whatsappLink(doc.contacts?.phone ?? doc.companies?.phone, text), '_blank', 'noopener');
    }
    setSent(true);
  };

  const isReceipt = doc.type === 'invoice' && doc.status === 'issued' && !(doc.owed > 0) && !quiet;
  const label = isReceipt
    ? sent ? t('Receipt sent') : t('Send receipt on WhatsApp')
    : sent ? t('Sent') : t('Send on WhatsApp');

  const buttons = (
    <>
      <Button variant={quiet ? 'secondary' : 'primary'} disabled={!org || file === undefined} onClick={send}>
        <MessageSquare {...icon} />
        {label}
      </Button>
      <DropdownMenuRoot>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary">{t('Print or PDF')}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => window.print()}>
            <Printer {...icon} />
            {t('Print')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!file} onSelect={() => file && downloadFile(file)}>
            <Download {...icon} />
            {t('Download the PDF')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenuRoot>
    </>
  );
  return quiet ? buttons : <div className="flex flex-col gap-3">{buttons}</div>;
}

import { useEffect, useState } from 'react';
import { Download, MessageCircle, Printer } from 'lucide-react';
import { useOrg } from '../../hooks/use-shop';
import { documentText, whatsappLink } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { documentPdf, downloadFile } from '../../lib/pdf';
import type { DocumentWithDetails } from '../../types/schema';

/**
 * Send, save or print. Phones can hand the PDF straight to WhatsApp through the
 * share sheet; computers can't, so there the PDF downloads and WhatsApp opens with
 * the text ready.
 */
export function DocumentActions({ doc }: { doc: DocumentWithDetails }) {
  const { data: org } = useOrg();
  const [file, setFile] = useState<File | null>(null);

  // Prepared ahead of time: browsers only allow sharing directly after a tap.
  useEffect(() => {
    let current = true;
    setFile(null);
    if (org) documentPdf(doc, org).then((pdf) => current && setFile(pdf));
    return () => {
      current = false;
    };
  }, [doc, org]);

  if (!org) return null;
  const phone = window.matchMedia('(pointer: coarse)').matches;
  const canShare = phone && file !== null && Boolean(navigator.canShare?.({ files: [file] }));
  const link = whatsappLink(doc.contacts?.phone, documentText(doc, org));
  const button =
    'flex-1 inline-flex items-center justify-center gap-2 px-3 py-3 rounded-radius-md text-sm font-[510] transition-colors disabled:opacity-50';
  const secondary = `${button} bg-bg-surface border border-border-default text-text-primary hover:bg-bg-surface-2`;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={!file}
        onClick={() => {
          if (!file) return;
          if (canShare) {
            // Rejects when the person closes the share sheet, which needs no message.
            navigator.share({ files: [file], text: documentText(doc, org) }).catch(() => {});
          } else {
            downloadFile(file);
            window.open(link, '_blank', 'noopener');
          }
        }}
        className={`${button} bg-success text-text-primary hover:opacity-90`}
      >
        <MessageCircle size={16} />
        WhatsApp
      </button>
      <button type="button" disabled={!file} onClick={() => file && downloadFile(file)} className={secondary}>
        <Download size={16} />
        PDF
      </button>
      <button type="button" onClick={() => window.print()} className={secondary}>
        <Printer size={16} />
        {t('Print')}
      </button>
    </div>
  );
}

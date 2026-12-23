import { MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useOrg, useDocuments } from '../../hooks/use-shop';
import { format, money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { documentName, fullName, reminderText, whatsappLink } from '../../lib/documents';
import type { Contact } from '../../types/schema';

/** Everything issued to a customer, what they still owe, and a ready-written reminder. */
export function CustomerPurchases({ contact }: { contact: Contact }) {
  const navigate = useNavigate();
  const { data: org } = useOrg();
  const { data: documents } = useDocuments({ contactId: contact.id, limit: 200 });
  const owed = (documents ?? []).reduce((sum, doc) => sum + doc.owed, 0);

  return (
    <div className="bg-bg-panel border border-border-default rounded-radius-lg p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-[590] text-text-primary">{t('Documents')}</h2>
          {owed > 0 && <p className="text-sm text-warning mt-1">{t('{amount} to pay', { amount: money(owed) })}</p>}
        </div>
        {owed > 0 && org && (
          <a
            href={whatsappLink(contact.phone, reminderText(fullName(contact), owed, org))}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-radius-md bg-success text-sm font-[510] text-text-primary hover:text-text-primary hover:opacity-90"
          >
            <MessageCircle size={15} />
            {t('Send a reminder')}
          </a>
        )}
      </div>
      {documents?.length ? (
        <ul className="divide-y divide-border-subtle">
          {documents.slice(0, 8).map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                onClick={() => navigate(`/documents/${doc.id}`)}
                className="w-full flex items-center gap-3 py-2.5 text-left text-sm hover:bg-bg-hover rounded transition-colors"
              >
                <span className="flex-1 min-w-0 truncate text-text-secondary">
                  {documentName(doc)}
                </span>
                <span className="text-xs text-text-tertiary shrink-0">{format(new Date(doc.created_at), 'MMM d')}</span>
                <span className="text-text-primary tabular-nums shrink-0">
                  {money(doc.total)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-tertiary">{t('No documents yet.')}</p>
      )}
    </div>
  );
}

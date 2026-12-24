import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { useLogReminder, useOrg } from '../../hooks/use-shop';
import { reminderText, whatsappLink } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

interface RemindButtonProps {
  /** The unpaid invoices this reminder is about. */
  documentIds: string[];
  name: string;
  phone: string | null | undefined;
  owed: number;
  label?: string;
  className?: string;
}

/** Opens WhatsApp with the reminder written, and remembers it was sent. */
export function RemindButton({ documentIds, name, phone, owed, label, className }: RemindButtonProps) {
  const { data: org } = useOrg();
  const logReminder = useLogReminder();
  const [sent, setSent] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      // Holds the hidden name, which would otherwise widen the page from inside a table.
      className={cn('relative', className)}
      disabled={!org}
      onClick={() => {
        if (!org) return;
        window.open(whatsappLink(phone, reminderText(name, owed, org)), '_blank', 'noopener');
        logReminder.mutate(documentIds);
        setSent(true);
      }}
    >
      {!sent && <MessageSquare size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />}
      {sent ? t('Reminder sent') : (label ?? t('Remind'))}
      {name && <span className="sr-only">{name}</span>}
    </Button>
  );
}

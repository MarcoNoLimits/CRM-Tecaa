import { useDocuments } from '../../hooks/use-shop';
import { relativeDay } from '../../lib/dates';
import { documentName } from '../../lib/documents';
import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { sameCustomer } from '../../lib/new-document';
import type { DocumentWithDetails } from '../../types/schema';
import type { Customer } from '../shop/customer-picker';
import { Button, Checkbox, Message, Skeleton } from '../ui';

interface NotePickerProps {
  customer: Customer;
  chosen: DocumentWithDetails[];
  onChange: (notes: DocumentWithDetails[]) => void;
}

/** The customer's delivery and transport notes that no invoice has charged for yet. */
export function NotePicker({ customer, chosen, onChange }: NotePickerProps) {
  const {
    data: notes,
    isError,
    refetch,
  } = useDocuments({
    types: ['delivery_note', 'transport_note'],
    status: 'issued',
    ...(customer.contactId ? { contactId: customer.contactId } : { companyId: customer.companyId ?? undefined }),
  });

  if (isError && !notes) {
    return (
      <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
        {t("Couldn't load the documents. Check your connection.")}
        <Button variant="secondary" onClick={() => refetch()}>
          {t('Try again')}
        </Button>
      </Message>
    );
  }
  if (!notes) return <Skeleton className="h-32" />;
  if (notes.length === 0) {
    return <p className="border p-4 text-text-tertiary">{t('This customer has no delivery left to invoice. Choose another customer, or make a simple invoice.')}</p>;
  }

  const picked = new Set(chosen.map((note) => note.id));
  // One invoice has one customer: a person buying for a company and for themselves gets two.
  const together = notes.filter((note) => sameCustomer(note, chosen[0] ?? notes[0]));
  const mixed = together.length < notes.length;
  const all = together.every((note) => picked.has(note.id));

  return (
    <fieldset className="border">
      <legend className="sr-only">{t('Deliveries to invoice')}</legend>
      <div className="flex flex-wrap items-center justify-between gap-x-4 bg-bg-panel py-1 pl-4 pr-1">
        <span className="type-small text-text-tertiary">{t('Deliveries to invoice')}</span>
        <Button variant="ghost" size="sm" onClick={() => onChange(all ? [] : together)}>
          {all ? t('Untick all') : t('Tick all')}
        </Button>
      </div>
      {notes.map((note) => {
        const id = `note-${note.id}`;
        const other = chosen.length > 0 && !sameCustomer(note, chosen[0]);
        return (
          <div key={note.id} className="flex items-center gap-4 border-t px-4 py-2">
            <Checkbox
              id={id}
              checked={picked.has(note.id)}
              disabled={other}
              onCheckedChange={(on) => onChange(on ? [...chosen, note] : chosen.filter(({ id }) => id !== note.id))}
            />
            <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
              <span className="min-w-0">
                <span className="block font-semibold">{documentName(note)}</span>
                <span className="type-small block break-words text-text-tertiary">
                  {relativeDay(note.created_at)}
                  {mixed && `, ${note.customer_name}`}
                </span>
              </span>
              <span className="type-mono">{money(note.total)}</span>
            </label>
          </div>
        );
      })}
      {mixed && <p className="type-small border-t px-4 py-3 text-text-tertiary">{t('One invoice can only group deliveries made to the same name.')}</p>}
    </fieldset>
  );
}

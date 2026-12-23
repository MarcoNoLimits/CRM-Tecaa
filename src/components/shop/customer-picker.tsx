import { useState } from 'react';
import { Building2, Plus, User, X } from 'lucide-react';
import { useCompanies } from '../../hooks/use-companies';
import { useContacts, useCreateContact } from '../../hooks/use-contacts';
import { useDebounce } from '../../hooks/use-debounce';
import { t } from '../../lib/i18n';
import { fullName } from '../../lib/documents';
import type { Contact } from '../../types/schema';

export interface Customer {
  contactId: string | null;
  companyId: string | null;
  name: string;
}

const fromContact = (contact: Contact): Customer => ({ contactId: contact.id, companyId: null, name: fullName(contact) });

const field =
  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md text-sm text-text-primary placeholder:text-text-quaternary focus:outline-none focus:ring-2 focus:ring-accent';

/** Find a person or company by name, or add one with just a name and a phone number. */
export function CustomerPicker({ value, onChange }: { value: Customer | null; onChange: (customer: Customer | null) => void }) {
  const [search, setSearch] = useState('');
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const query = useDebounce(search.trim(), 200);
  const { data: matches } = useContacts(query || undefined);
  const { data: companies } = useCompanies(query || undefined);
  const createContact = useCreateContact();

  if (value) {
    return (
      <div className="flex items-center gap-3 px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md">
        <User size={16} className="text-text-tertiary shrink-0" />
        <span className="flex-1 min-w-0 truncate text-sm font-[510] text-text-primary">{value.name}</span>
        <button
          type="button"
          aria-label={t('Remove customer')}
          onClick={() => onChange(null)}
          className="p-1 text-text-tertiary hover:text-text-primary"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  const add = async () => {
    const [first, ...rest] = search.trim().split(/\s+/);
    const created = await createContact.mutateAsync({
      first_name: first,
      last_name: rest.join(' '),
      phone: phone.trim() || null,
      status: 'active',
    });
    onChange(fromContact(created));
    setAdding(false);
    setSearch('');
    setPhone('');
  };

  return (
    <div className="space-y-2">
      <input
        className={field}
        value={search}
        placeholder={t('Customer name')}
        aria-label={t('Customer name')}
        onChange={(e) => {
          setSearch(e.target.value);
          setAdding(false);
        }}
      />
      {search.trim() && !adding && (
        <div className="border border-border-default rounded-radius-md divide-y divide-border-subtle overflow-hidden">
          {(matches ?? []).slice(0, 4).map((contact) => (
            <button
              type="button"
              key={contact.id}
              onClick={() => onChange(fromContact(contact))}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-bg-surface-2"
            >
              <span className="text-text-primary truncate">{fullName(contact)}</span>
              <span className="text-xs text-text-tertiary shrink-0">{contact.phone}</span>
            </button>
          ))}
          {(companies ?? []).slice(0, 3).map((company) => (
            <button
              type="button"
              key={company.id}
              onClick={() => onChange({ contactId: null, companyId: company.id, name: company.name })}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-bg-surface-2"
            >
              <span className="text-text-primary truncate">{company.name}</span>
              <Building2 size={14} className="text-text-tertiary shrink-0" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm font-[510] text-accent-hover hover:bg-bg-surface-2"
          >
            <Plus size={14} />
            {t('Add "{name}"', { name: search.trim() })}
          </button>
        </div>
      )}
      {adding && (
        <div className="flex gap-2">
          <input
            className={field}
            value={phone}
            inputMode="tel"
            placeholder={t('WhatsApp number')}
            aria-label={t('WhatsApp number')}
            onChange={(e) => setPhone(e.target.value)}
          />
          <button
            type="button"
            onClick={add}
            disabled={createContact.isPending}
            className="px-4 shrink-0 rounded-radius-md bg-accent hover:bg-accent-hover text-sm font-[510] text-text-primary"
          >
            {t('Add')}
          </button>
        </div>
      )}
    </div>
  );
}

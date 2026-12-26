import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useCompanies } from '../../hooks/use-companies';
import { useContacts, useCreateContact } from '../../hooks/use-contacts';
import { fullName } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { fold, matches } from '../../lib/new-document';
import type { ContactWithCompany } from '../../types/schema';
import { Combobox, type Option } from '../new-document/combobox';
import { Button, Field, Input, Message, PersonBadge } from '../ui';

export interface Customer {
  contactId: string | null;
  companyId: string | null;
  name: string;
}

interface CustomerPickerProps {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  /** Told while the form for a new customer is open. */
  onAdding?: (open: boolean) => void;
  /** Asks to finish that form first. */
  unfinished?: boolean;
  /** Given by <Field>, whose label then names the search field. */
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** A person who works for a company buys for that company: both names go on the document, and its debts and limit count. */
export const fromContact = (contact: Pick<ContactWithCompany, 'id' | 'first_name' | 'last_name' | 'company_id' | 'companies'>): Customer => ({
  contactId: contact.id,
  companyId: contact.company_id,
  name: [contact.companies?.name, fullName(contact)].filter(Boolean).join(', '),
});

/** Find a person or company by name or number, or add one with just a name and a WhatsApp number. */
export function CustomerPicker({ value, onChange, onAdding, unfinished = false, ...field }: CustomerPickerProps) {
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  // Choosing and changing swap the field for the name and back: the focus follows, but not on the first display.
  const moveFocus = useRef(false);
  const focusOnce = (element: HTMLElement | null) => {
    if (!element || !moveFocus.current) return;
    moveFocus.current = false;
    element.focus();
  };
  const choose = (customer: Customer | null) => {
    moveFocus.current = true;
    setSearch('');
    setAdding(false);
    onChange(customer);
  };
  const options = useCustomerOptions(search, choose, () => {
    moveFocus.current = true;
    setAdding(true);
  });

  if (value) {
    return (
      <div className="flex min-h-14 items-center gap-3 border border-border-strong py-1.5 pl-2 pr-1">
        <PersonBadge name={value.name} />
        <span className="min-w-0 flex-1 break-words font-semibold">{value.name}</span>
        <Button ref={focusOnce} variant="ghost" size="sm" onClick={() => choose(null)}>
          {t('Change')}
        </Button>
      </div>
    );
  }
  if (adding) {
    return (
      <NewCustomer
        name={search.trim()}
        phoneRef={focusOnce}
        onAdding={onAdding}
        unfinished={unfinished}
        onAdded={(contact) => choose(fromContact(contact))}
        onCancel={() => {
          moveFocus.current = true;
          setAdding(false);
        }}
      />
    );
  }
  return (
    <Combobox
      {...field}
      aria-label={field.id ? undefined : t('Customer name')}
      placeholder={t('Name or phone number')}
      inputRef={focusOnce}
      query={search}
      onQuery={setSearch}
      options={options}
      empty={t('Write a name to add a customer.')}
    />
  );
}

function useCustomerOptions(search: string, choose: (customer: Customer) => void, add: () => void): Option[] {
  const typed = search.trim();
  const { data: contacts = [] } = useContacts();
  const { data: companies = [] } = useCompanies();

  const people = contacts
    .filter((contact) => matches(typed, fullName(contact), contact.companies?.name, contact.phone, contact.phone?.replace(/\D/g, '')))
    .sort((a, b) => Number(fold(fullName(b)).startsWith(fold(typed))) - Number(fold(fullName(a)).startsWith(fold(typed))))
    .slice(0, 6);
  const businesses = typed ? companies.filter((company) => matches(typed, company.name, company.phone)).slice(0, 3) : [];

  const row = (name: string, detail: string | null) => (
    <>
      <PersonBadge name={name} />
      <span className="min-w-0">
        <span className="block break-words font-semibold">{name}</span>
        {detail && <span className="type-small block text-text-tertiary">{detail}</span>}
      </span>
    </>
  );
  return [
    ...people.map((contact) => ({
      key: contact.id,
      content: row(fullName(contact), [contact.phone, contact.companies?.name].filter(Boolean).join(', ')),
      onSelect: () => choose(fromContact(contact)),
    })),
    ...businesses.map((company) => ({
      key: company.id,
      content: row(company.name, [t('Company'), company.phone].filter(Boolean).join(', ')),
      onSelect: () => choose({ contactId: null, companyId: company.id, name: company.name }),
    })),
    ...(typed
      ? [
          {
            key: 'add',
            content: (
              <span className="flex min-w-0 items-center gap-2 font-semibold text-accent">
                <Plus size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
                <span className="min-w-0 break-words">{t('Add "{name}"', { name: typed })}</span>
              </span>
            ),
            onSelect: add,
          },
        ]
      : []),
  ];
}

interface NewCustomerProps {
  name: string;
  phoneRef: (element: HTMLElement | null) => void;
  onAdding?: (open: boolean) => void;
  unfinished: boolean;
  onAdded: (contact: ContactWithCompany) => void;
  onCancel: () => void;
}

function NewCustomer({ name: typed, phoneRef, onAdding, unfinished, onAdded, onCancel }: NewCustomerProps) {
  const tell = useRef(onAdding);
  useEffect(() => {
    const told = tell.current;
    told?.(true);
    return () => told?.(false);
  }, []);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (unfinished) addButton.current?.focus();
  }, [unfinished]);
  const [name, setName] = useState(typed);
  const [phone, setPhone] = useState('');
  const create = useCreateContact();
  const save = () => {
    const [first, ...rest] = name.trim().split(/\s+/);
    if (!first || create.isPending) return;
    create.mutate({ first_name: first, last_name: rest.join(' '), phone: phone.trim() || null, status: 'active' }, { onSuccess: onAdded });
  };
  const saveOnEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    save();
  };
  return (
    <div role="group" aria-label={t('New customer')} className="flex flex-col gap-3 border p-4">
      <Field label={t('Customer name')} quiet>
        <Input value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} onKeyDown={saveOnEnter} />
      </Field>
      <Field label={t('WhatsApp number')} quiet>
        <Input ref={phoneRef} type="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} onKeyDown={saveOnEnter} />
      </Field>
      {create.isError && <Message tone="error">{t('The customer was not saved. Check your connection, then try again.')}</Message>}
      {unfinished && !create.isError && <Message tone="error">{t('Add this customer or cancel, then continue.')}</Message>}
      <div className="flex flex-wrap gap-3">
        <Button ref={addButton} variant="secondary" disabled={!name.trim()} isLoading={create.isPending} onClick={save}>
          {t('Add')}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  );
}

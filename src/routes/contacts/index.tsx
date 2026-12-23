import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, Plus } from 'lucide-react';
import { useUIStore } from '../../stores/ui-store';
import { useContacts, useDeleteContact, useUpdateContact } from '../../hooks/use-contacts';
import { useDebounce } from '../../hooks/use-debounce';
import { Button, Skeleton } from '../../components/ui';
import { ConfirmButton } from '../../components/ui/confirm-button';
import type { ContactWithCompany } from '../../types/schema';
import { t } from '../../lib/i18n';
import { format } from '../../lib/format';

const STATUS_STYLES: Record<string, { badge: string; label: string }> = {
  active:   { badge: 'bg-success/10 text-success border border-success/20', label: 'Active' },
  lead:     { badge: 'bg-accent/10 text-accent border border-accent/20', label: 'Lead' },
  inactive: { badge: 'bg-bg-surface text-text-tertiary border border-border-default', label: 'Inactive' },
  archived: { badge: 'text-text-quaternary border border-border-subtle bg-transparent', label: 'Archived' },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.inactive;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-radius-full text-xs font-[510] ${s.badge}`}>
      {t(s.label)}
    </span>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <tr key={i} className="border-b border-border-subtle">
          <td className="px-4 py-3"><Skeleton className="h-4 w-4 rounded" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
          <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-radius-full" /></td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
        </tr>
      ))}
    </>
  );
}

export default function ContactsIndex() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const { data: contacts, isLoading, isError, error } = useContacts(debouncedSearch || undefined);
  const { openDrawer } = useUIStore();
  const updateContact = useUpdateContact();
  const deleteContact = useDeleteContact();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allSelected = Boolean(contacts?.length) && (contacts ?? []).every((c) => selected.has(c.id));

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-[590] text-text-primary">{t('Customers')}</h1>
          <p className="text-sm text-text-tertiary mt-0.5">
            {contacts ? t('{count} customer|{count} customers', { count: contacts.length }) : t('Loading…')}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => openDrawer('contact')}
        >
          <Plus size={16} className="mr-1.5" />
          {t('New Customer')}
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-quaternary pointer-events-none" />
        <input
          type="text"
          placeholder={t('Search customers…')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelected(new Set());
          }}
          className="w-full bg-bg-surface border border-border-default rounded-radius-md pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-quaternary focus:outline-none focus:border-border-hover transition-colors"
        />
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 bg-bg-surface border border-border-default rounded-radius-lg">
          <span className="text-sm font-[510] text-text-primary">{t('{count} selected', { count: selected.size })}</span>
          <select
            aria-label={t('Set status')}
            value=""
            onChange={(e) => {
              const status = e.target.value as ContactWithCompany['status'];
              for (const id of selected) updateContact.mutate({ id, status });
              setSelected(new Set());
            }}
            className="px-2 py-1.5 bg-bg-panel border border-border-default rounded-radius-md text-sm text-text-secondary"
          >
            <option value="" disabled>{t('Set status…')}</option>
            <option value="active">{t('Active')}</option>
            <option value="lead">{t('Lead')}</option>
            <option value="inactive">{t('Inactive')}</option>
            <option value="archived">{t('Archived')}</option>
          </select>
          <ConfirmButton
            onConfirm={() => {
              for (const id of selected) deleteContact.mutate(id);
              setSelected(new Set());
            }}
          />
          <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-text-tertiary hover:text-text-primary">
            {t('Clear')}
          </button>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="rounded-radius-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {t('Failed to load customers:')}{' '}{error instanceof Error ? error.message : t('Unknown error')}
        </div>
      )}

      {/* Table */}
      <div className="bg-bg-panel border border-border-default rounded-radius-lg overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border-default">
              <th className="px-4 py-3 text-left w-10">
                <input
                  type="checkbox"
                  aria-label={t('Select all customers')}
                  className="accent-accent"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set((contacts ?? []).map((c) => c.id)))}
                />
              </th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Name')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Email')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Company')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Status')}</th>
              <th className="px-4 py-3 text-left font-[510] text-text-tertiary">{t('Created')}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <SkeletonRows />
            ) : contacts && contacts.length > 0 ? (
              contacts.map((contact: ContactWithCompany) => (
                <tr
                  key={contact.id}
                  onClick={() => navigate(`/contacts/${contact.id}`)}
                  className="border-b border-border-subtle hover:bg-bg-hover cursor-pointer transition-colors last:border-0"
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${contact.first_name} ${contact.last_name}`}
                      className="accent-accent"
                      checked={selected.has(contact.id)}
                      onChange={() => toggle(contact.id)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-[510] text-text-primary">
                      {contact.first_name} {contact.last_name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {contact.email ?? <span className="text-text-quaternary">—</span>}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">
                    {contact.companies?.name ?? <span className="text-text-quaternary">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={contact.status} />
                  </td>
                  <td className="px-4 py-3 text-text-tertiary">
                    {format(new Date(contact.created_at), 'MMM d, yyyy')}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-radius-full bg-bg-surface-2 flex items-center justify-center">
                      <Users size={22} className="text-text-quaternary" />
                    </div>
                    <p className="font-[510] text-text-secondary">{t('No customers yet')}</p>
                    <p className="text-sm text-text-tertiary">{t('Get started by adding your first customer.')}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openDrawer('contact')}
                    >
                      <Plus size={14} className="mr-1.5" />
                      {t('Add your first customer')}
                    </Button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

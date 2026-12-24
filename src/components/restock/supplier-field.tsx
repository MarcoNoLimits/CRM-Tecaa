import { useState } from 'react';
import { useSaveSupplier, useSuppliers } from '../../hooks/use-shop';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { Button, Field, Input, Message, NativeSelect } from '../ui';

/** The option that opens the small form; no supplier has this as its id. */
export const NEW_SUPPLIER = 'new';

const LIST = 'restock-supplier';
/** The small form closes: back to the list it came from. */
const focusList = () => document.getElementById(LIST)?.focus();

export function SupplierField({ value, onChange, error }: { value: string; onChange: (id: string) => void; error?: string | null }) {
  const { data: suppliers, isError, refetch } = useSuppliers();
  return (
    <>
      <Field label={t('Supplier')} error={value !== NEW_SUPPLIER && error}>
        <NativeSelect id={LIST} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('No supplier')}</option>
          {suppliers?.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
          <option value={NEW_SUPPLIER}>{t('Add a supplier')}</option>
        </NativeSelect>
      </Field>
      {isError && (
        <Message tone="error" className="flex flex-col items-start gap-3">
          {t("Couldn't load the suppliers. Check your connection.")}
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      )}
      {value === NEW_SUPPLIER && (
        <NewSupplier
          names={suppliers?.map((supplier) => supplier.name) ?? []}
          error={error}
          onSaved={(id) => {
            onChange(id);
            focusList();
          }}
          onCancel={() => {
            onChange('');
            focusList();
          }}
        />
      )}
    </>
  );
}

interface NewSupplierProps {
  names: string[];
  error?: string | null;
  onSaved: (id: string) => void;
  onCancel: () => void;
}

function NewSupplier({ names, error, onSaved, onCancel }: NewSupplierProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const save = useSaveSupplier();
  const taken = names.some((other) => other.toLowerCase() === name.trim().toLowerCase());

  return (
    <form
      className="flex flex-col gap-4 border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || taken || save.isPending) return;
        save.mutate({ name: name.trim(), phone: phone.trim() || null }, { onSuccess: (supplier) => onSaved(supplier.id) });
      }}
    >
      <Field quiet label={t('Supplier name')} error={taken ? t('This supplier already exists') : error}>
        <Input autoFocus autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field quiet label={t('Phone')}>
        <Input type="tel" autoComplete="off" placeholder={t('Optional')} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      {save.isError && <Message tone="error">{errorText(save.error)}</Message>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" size="sm" isLoading={save.isPending} disabled={!name.trim() || taken}>
          {t('Save this supplier')}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={save.isPending}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  );
}

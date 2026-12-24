import { useState } from 'react';
import { useDocuments, useOrg, useUpdateOrg } from '../../hooks/use-shop';
import { CURRENCIES } from '../../lib/format';
import { errorText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import type { Org } from '../../types/schema';
import { LoadError } from '../settings/load-error';
import { Button, Field, Input, Message, NativeSelect, NumberInput, Skeleton } from '../ui';

export function ShopSettings() {
  const { data: org, isError, refetch } = useOrg();
  if (org) return <ShopForm org={org} />;
  if (isError) return <LoadError onRetry={refetch} />;
  return <Skeleton className="h-96 w-full" />;
}

const TEXTS = ['name', 'phone', 'address', 'tax_id', 'receipt_note'] as const;

/** Keeps what is being typed even when the shop is loaded again in the background. */
function ShopForm({ org }: { org: Org }) {
  const update = useUpdateOrg();
  const [values, setValues] = useState(() => ({
    name: org.name,
    phone: org.phone ?? '',
    address: org.address ?? '',
    tax_id: org.tax_id ?? '',
    receipt_note: org.receipt_note ?? '',
    tax_rate: String(Number(org.tax_rate)),
    currency: org.currency,
  }));
  // The amounts already written would change meaning.
  const locked = Boolean(useDocuments({ limit: 1 }).data?.length);
  const [checked, setChecked] = useState(false);

  const change = (part: Partial<typeof values>) => {
    update.reset();
    setValues({ ...values, ...part });
  };
  const typed = (key: (typeof TEXTS)[number]) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change({ [key]: e.target.value }),
  });

  const noName = !values.name.trim() && t('Write the name to print on your documents.');
  const badRate = Number(values.tax_rate || 0) >= 100 && t('Write a rate under 100, for example 18.');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (noName || badRate) return;
    const optional = (text: string) => text.trim() || null;
    update.mutate({
      id: org.id,
      name: values.name.trim(),
      phone: optional(values.phone),
      address: optional(values.address),
      tax_id: optional(values.tax_id),
      receipt_note: optional(values.receipt_note),
      tax_rate: Number(values.tax_rate || 0),
      currency: values.currency,
    });
  };

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('Shop name')} error={checked && noName} className="sm:col-span-2">
          <Input autoComplete="organization" {...typed('name')} />
        </Field>
        <Field label={t('Phone')}>
          <Input type="tel" autoComplete="tel" {...typed('phone')} />
        </Field>
        <Field label={t('Address')}>
          <Input autoComplete="street-address" {...typed('address')} />
        </Field>
        <Field label={t('Your tax number')}>
          <Input autoComplete="off" {...typed('tax_id')} />
        </Field>
        <Field label={t('Tax included in your prices (%)')} error={badRate} hint={t("Write 0 if you don't charge this tax.")}>
          <NumberInput decimals={2} value={values.tax_rate} onChange={(tax_rate) => change({ tax_rate })} />
        </Field>
        <Field label={t('Currency')} hint={locked && t('It can no longer change: your documents already use it.')}>
          <NativeSelect disabled={locked} value={values.currency} onChange={(e) => change({ currency: e.target.value })}>
            {Object.entries(CURRENCIES).map(([code, { label }]) => (
              <option key={code} value={code}>
                {t(label)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t('Message at the bottom of documents')} className="sm:col-span-2">
          <Input placeholder={t('Thank you, see you soon')} {...typed('receipt_note')} />
        </Field>
      </div>
      {update.isError && <Message tone="error">{errorText(update.error)}</Message>}
      {update.isSuccess && <Message tone="success">{t('Saved')}</Message>}
      <Button type="submit" isLoading={update.isPending} className="self-start">
        {t('Save')}
      </Button>
    </form>
  );
}

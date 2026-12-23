import { useEffect, useState } from 'react';
import { useOrg, useUpdateOrg } from '../../hooks/use-shop';
import { DEMO_DATA_KEY, isDemo } from '../../lib/demo/mode';
import { CURRENCIES } from '../../lib/format';
import { t, useLanguageStore, type Language } from '../../lib/i18n';
import type { Org } from '../../types/schema';
import { Button, Input } from '../ui';

const select =
  'w-full px-3 py-2 bg-bg-surface border border-border-default rounded-radius-md text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent';

export function LanguageSelect({ id }: { id?: string }) {
  const { language, setLanguage } = useLanguageStore();
  return (
    <select
      id={id}
      aria-label={t('Language')}
      value={language}
      onChange={(e) => {
        setLanguage(e.target.value as Language);
        if (isDemo) {
          // The sample data is written in the visitor's language, so it starts again.
          sessionStorage.removeItem(DEMO_DATA_KEY);
          window.location.reload();
        }
      }}
      className={select}
    >
      <option value="fr">Français</option>
      <option value="en">English</option>
    </select>
  );
}

export function ShopSettings() {
  const { data: org } = useOrg();
  const update = useUpdateOrg();
  const [values, setValues] = useState<Org | null>(null);
  useEffect(() => {
    if (org) setValues(org);
  }, [org]);
  if (!values) return null;

  const text = (key: 'name' | 'phone' | 'address' | 'tax_id' | 'receipt_note', label: string, placeholder?: string) => (
    <div className="space-y-1.5">
      <label htmlFor={`shop-${key}`} className="block text-sm font-[510] text-text-secondary">
        {label}
      </label>
      <Input
        id={`shop-${key}`}
        value={values[key] ?? ''}
        placeholder={placeholder}
        onChange={(e) => {
          update.reset();
          setValues({ ...values, [key]: e.target.value });
        }}
      />
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const { id, name, phone, address, tax_id, tax_rate, receipt_note, currency } = values;
        update.mutate({ id, name: name.trim(), phone, address, tax_id, tax_rate, receipt_note, currency });
      }}
      className="max-w-lg space-y-4 bg-bg-panel border border-border-default rounded-radius-lg p-5"
    >
      {text('name', t('Shop name'))}
      {text('phone', t('Phone'))}
      {text('address', t('Address'))}
      {text('tax_id', t('Tax number'))}
      <div className="space-y-1.5">
        <label htmlFor="shop-tax" className="block text-sm font-[510] text-text-secondary">
          {t('Tax included in your prices (%)')}
        </label>
        <Input
          id="shop-tax"
          type="number"
          min={0}
          max={99}
          step="any"
          value={values.tax_rate}
          onChange={(e) => setValues({ ...values, tax_rate: Number(e.target.value) })}
        />
      </div>
      {text('receipt_note', t('Message at the bottom of documents'), t('Thank you, see you soon'))}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="shop-currency" className="block text-sm font-[510] text-text-secondary">
            {t('Currency')}
          </label>
          <select
            id="shop-currency"
            value={values.currency}
            onChange={(e) => setValues({ ...values, currency: e.target.value })}
            className={select}
          >
            {Object.entries(CURRENCIES).map(([code, { label }]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="shop-language" className="block text-sm font-[510] text-text-secondary">
            {t('Language')}
          </label>
          <LanguageSelect id="shop-language" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={!values.name.trim() || update.isPending}>
          {t('Save')}
        </Button>
        {update.isSuccess && <span className="text-sm text-success">{t('Saved')}</span>}
        {update.isError && <span className="text-sm text-error">{t("Couldn't save. Try again.")}</span>}
      </div>
    </form>
  );
}

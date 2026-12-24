import { money } from '../../lib/format';
import { t } from '../../lib/i18n';
import { type Debt, goesOver } from '../../lib/new-document';
import { cn } from '../../lib/utils';
import { type Customer, CustomerPicker } from '../shop/customer-picker';
import { Field } from '../ui';

interface CustomerFieldProps {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  debts: Debt[];
  /** What this document adds to the debt; 0 when it is paid or is not an invoice. */
  added: number;
  optional: boolean;
  error: string | false;
}

export function CustomerField({ value, onChange, debts, added, optional, error }: CustomerFieldProps) {
  const over = debts.find((debt) => added > 0 && goesOver(debt, added));
  const debt = over ?? debts[0];
  return (
    <div className="flex flex-col gap-2">
      <Field label={t('Customer')} error={error} hint={!value && optional && t('Leave it empty for a walk-in customer.')}>
        <CustomerPicker value={value} onChange={onChange} />
      </Field>
      {value && debt && (
        <p aria-live="polite" className={cn('type-small', over ? 'text-error' : 'text-text-tertiary')}>
          {debtText(debt, Boolean(over))}
        </p>
      )}
    </div>
  );
}

function debtText({ owed, limit }: Debt, over: boolean) {
  if (over) return t('Over the limit of {limit}: already owes {owed}', { limit: money(limit), owed: money(owed) });
  const owes = owed > 0 ? t('Already owes {owed}.', { owed: money(owed) }) : t('Owes nothing.');
  return limit === null ? owes : `${owes} ${t('Limit: {limit}', { limit: money(limit) })}`;
}

import { t } from '../../lib/i18n';
import type { Debt } from '../../lib/new-document';
import { CustomerDebt } from '../shop/customer-debt';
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
  return (
    <div className="flex flex-col gap-2">
      <Field label={t('Customer')} error={error} hint={!value && optional && t('Leave it empty for a walk-in customer.')}>
        <CustomerPicker value={value} onChange={onChange} />
      </Field>
      {value && <CustomerDebt debts={debts} added={added} />}
    </div>
  );
}

import { METHOD_NAMES } from '../../lib/documents';
import { t } from '../../lib/i18n';
import { PAYMENT_METHODS, type PaymentMethod } from '../../types/schema';
import { Segmented } from '../ui/segmented';

interface PaymentMethodsProps<T extends PaymentMethod | 'credit'> {
  value: T;
  onChange: (method: T) => void;
  columns?: number;
  /** Adds "On credit" to the six ways to pay. */
  credit?: T extends 'credit' ? boolean : never;
}

export function PaymentMethods<T extends PaymentMethod | 'credit'>({ value, onChange, credit, columns = 3 }: PaymentMethodsProps<T>) {
  const options = PAYMENT_METHODS.map((method) => ({ value: method as T, label: t(METHOD_NAMES[method]) }));
  if (credit) options.push({ value: 'credit' as T, label: t('On credit') });
  return <Segmented label={t('Payment method')} options={options} value={value} onChange={onChange} columns={columns} />;
}

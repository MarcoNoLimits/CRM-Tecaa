import { t } from '../../lib/i18n';
import { METHOD_NAMES } from '../../lib/documents';
import { cn } from '../../lib/utils';
import { PAYMENT_METHODS, type PaymentMethod } from '../../types/schema';

export function PaymentMethods({ value, onChange }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label={t('Payment method')}>
      {PAYMENT_METHODS.map((method) => (
        <button
          key={method}
          type="button"
          aria-pressed={value === method}
          onClick={() => onChange(method)}
          className={cn(
            'px-2 py-3 text-sm font-[510] rounded-radius-md border transition-colors',
            value === method
              ? 'bg-accent border-accent text-text-primary'
              : 'bg-bg-surface border-border-default text-text-secondary hover:bg-bg-surface-2',
          )}
        >
          {t(METHOD_NAMES[method])}
        </button>
      ))}
    </div>
  );
}

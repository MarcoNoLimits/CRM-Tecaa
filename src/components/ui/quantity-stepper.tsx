import { Minus, Plus } from 'lucide-react';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';

interface QuantityStepperProps {
  /** What is being counted, for screen readers. */
  name: string;
  value: number;
  onChange: (value: number) => void;
}

/** One bordered box: − 2 +. The number can be typed too. Reaching 0 is up to the caller (usually: remove the line). */
export function QuantityStepper({ name, value, onChange }: QuantityStepperProps) {
  const step = 'flex size-11 items-center justify-center hover:bg-bg-surface-2';
  return (
    <div className="inline-flex shrink-0 border border-border-strong bg-bg-surface">
      <button type="button" className={step} aria-label={t('One less: {name}', { name })} onClick={() => onChange(Math.max(0, value - 1))}>
        <Minus size={20} strokeWidth={1.5} aria-hidden />
      </button>
      <input
        key={value}
        aria-label={t('Quantity of {name}', { name })}
        inputMode="decimal"
        defaultValue={quantity(value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const typed = Number(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''));
          if (e.target.value.trim() && Number.isFinite(typed) && typed !== value) onChange(typed);
          // A quantity that is refused must not stay on screen; an accepted one redraws the field.
          e.target.value = quantity(value);
        }}
        className="type-mono w-10 bg-transparent text-center"
      />
      <button type="button" className={step} aria-label={t('One more: {name}', { name })} onClick={() => onChange(value + 1)}>
        <Plus size={20} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}

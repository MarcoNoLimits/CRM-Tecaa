import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { quantity } from '../../lib/documents';
import { t } from '../../lib/i18n';

interface QuantityStepperProps {
  /** What is being counted, for screen readers. */
  name: string;
  value: number;
  onChange: (value: number) => void;
  /** One less than 1 takes the line away: a cross says so. */
  removes?: boolean;
}

/** One bordered box: − 2 +. The number can be typed too. Reaching 0 is up to the caller (usually: remove the line). */
export function QuantityStepper({ name, value, onChange, removes }: QuantityStepperProps) {
  const last = removes && value <= 1;
  const Less = last ? X : Minus;
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!field.current) return;
    field.current.value = quantity(value);
    // After Enter the field stays ready for another number.
    if (document.activeElement === field.current) field.current.select();
  }, [value]);
  const save = (input: HTMLInputElement) => {
    const typed = Number(input.value.replace(',', '.').replace(/[^\d.]/g, ''));
    if (input.value.trim() && Number.isFinite(typed) && typed !== value) onChange(typed);
    // A quantity that is refused must not stay on screen; an accepted one comes back with the new value.
    input.value = quantity(value);
  };
  const step = 'flex size-11 items-center justify-center hover:bg-bg-surface-2';
  return (
    <div className="inline-flex shrink-0 border border-border-strong bg-bg-surface">
      <button type="button" className={step} aria-label={last ? t('Remove {name}', { name }) : t('One less: {name}', { name })} onClick={() => onChange(Math.max(0, value - 1))}>
        <Less size={20} strokeWidth={1.5} aria-hidden />
      </button>
      <input
        ref={field}
        aria-label={t('Quantity of {name}', { name })}
        inputMode="decimal"
        defaultValue={quantity(value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          save(e.currentTarget);
          e.currentTarget.select();
        }}
        onBlur={(e) => save(e.target)}
        className="type-mono w-11 bg-transparent text-center"
      />
      <button type="button" className={step} aria-label={t('One more: {name}', { name })} onClick={() => onChange(value + 1)}>
        <Plus size={20} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}

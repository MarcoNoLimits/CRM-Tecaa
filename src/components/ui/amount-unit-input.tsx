import { useLayoutEffect, useRef, useState } from 'react';
import { currencySymbol, groupDigits } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import type { DiscountUnit } from '../../types/schema';
import { fieldLook } from './input';

/**
 * Keeps digits and one decimal point: "12 500,5" becomes "12500.5". What goes past the allowed decimals is
 * left out. The point itself stays, or "12,5" typed in francs would become 125.
 */
export const cleanNumber = (typed: string, decimals = 3) => {
  const [whole, ...rest] = typed.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, decimals)}` : whole;
};

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  /** Digits as typed, without spaces: '12500'. */
  value: string;
  onChange: (value: string) => void;
  /** 3 for a quantity, 2 for a price or a rate. */
  decimals?: number;
}

/** A number that reads "12 500" when you leave the field. */
export function NumberInput({ value, onChange, decimals = 3, className, onFocus, onBlur, ...props }: NumberInputProps) {
  const [typing, setTyping] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // Losing its spaces also loses the selection, and what is typed next would be added to the old amount.
  useLayoutEffect(() => {
    if (typing) field.current?.select();
  }, [typing]);
  return (
    <input
      ref={field}
      inputMode="decimal"
      autoComplete="off"
      value={typing ? value : groupDigits(value.replace(/\.$/, ''))}
      onChange={(e) => onChange(cleanNumber(e.target.value, decimals))}
      onFocus={(e) => {
        setTyping(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setTyping(false);
        onBlur?.(e);
      }}
      className={cn(fieldLook, className)}
      {...props}
    />
  );
}

interface AmountUnitInputProps extends NumberInputProps {
  unit: DiscountUnit;
  onUnitChange: (unit: DiscountUnit) => void;
}

/** A discount: an amount with a button that switches between % and the shop's currency. */
export function AmountUnitInput({ unit, onUnitChange, className, ...props }: AmountUnitInputProps) {
  const other = unit === 'percent' ? currencySymbol() : '%';
  return (
    <div className={cn('flex', className)}>
      <NumberInput className="flex-1" decimals={2} {...props} />
      <button
        type="button"
        aria-label={t('Switch to {unit}', { unit: other })}
        onClick={() => onUnitChange(unit === 'percent' ? 'amount' : 'percent')}
        className="min-h-11 w-[76px] shrink-0 border border-l-0 border-border-strong bg-bg-surface font-semibold hover:bg-bg-surface-2"
      >
        {unit === 'percent' ? '%' : currencySymbol()}
      </button>
    </div>
  );
}

import { currencySymbol } from '../../lib/format';
import { NumberInput } from '../ui/amount-unit-input';
import { cn } from '../../lib/utils';

interface AmountInputProps {
  id?: string;
  /** Only when there is no visible <Field> label. */
  label?: string;
  /** Digits as typed, without spaces: '12500'. */
  value: string;
  onChange: (value: string) => void;
  /** Left out for a price; currencyDecimals() for money that changes hands. */
  decimals?: number;
  className?: string;
  autoFocus?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** Number field with the shop's currency beside it. */
export function AmountInput({ label, decimals = 2, className, ...props }: AmountInputProps) {
  return (
    <div className="relative">
      <NumberInput aria-label={label} decimals={decimals} className={cn('pr-16', className)} {...props} />
      <span aria-hidden className="type-small pointer-events-none absolute right-3 top-3 text-text-tertiary">
        {currencySymbol()}
      </span>
    </div>
  );
}

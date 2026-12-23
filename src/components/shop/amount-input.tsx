import { currencySymbol } from '../../lib/format';
import { cn } from '../../lib/utils';

interface AmountInputProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Number field with the shop's currency beside it. */
export function AmountInput({ id, label, value, onChange, className }: AmountInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        aria-label={label}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))}
        className={cn(
          'w-full pl-3 pr-16 py-2 bg-bg-surface border border-border-default rounded-radius-md text-sm text-text-primary tabular-nums',
          'focus:outline-none focus:ring-2 focus:ring-accent',
          className,
        )}
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-tertiary pointer-events-none">
        {currencySymbol()}
      </span>
    </div>
  );
}

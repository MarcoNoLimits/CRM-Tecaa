import * as RadixCheckbox from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CheckboxProps {
  checked?: boolean | 'indeterminate';
  onCheckedChange?: (checked: boolean | 'indeterminate') => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: CheckboxProps) {
  return (
    <RadixCheckbox.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        // The box is 24px; the invisible edge around it makes 44px to tap.
        'relative flex size-6 shrink-0 items-center justify-center border border-border-strong bg-bg-surface transition-colors',
        // Counted from inside the 1px border.
        "after:absolute after:-inset-[11px] after:content-['']",
        'data-[state=checked]:bg-accent data-[state=checked]:border-accent',
        'data-[state=indeterminate]:bg-accent data-[state=indeterminate]:border-accent',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
    >
      <RadixCheckbox.Indicator>
        {checked === 'indeterminate' ? (
          <Minus size={18} strokeWidth={2} className="text-on-accent" aria-hidden />
        ) : (
          <Check size={18} strokeWidth={2} className="text-on-accent" aria-hidden />
        )}
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );
}

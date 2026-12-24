import { ChevronDown } from 'lucide-react';
import React from 'react';
import { cn } from '../../lib/utils';

/** Shared by every field: 44px, a visible border, red when the value is wrong. */
export const fieldLook = cn(
  'w-full min-w-0 min-h-11 border border-border-strong bg-bg-surface px-3 py-[9px] text-base text-text-primary',
  'placeholder:text-text-tertiary aria-[invalid=true]:border-error',
  'disabled:cursor-not-allowed disabled:bg-bg-surface-2 disabled:text-text-tertiary',
);

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldLook, className)} {...props} />
));
Input.displayName = 'Input';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, rows = 3, ...props }, ref) => <textarea ref={ref} rows={rows} className={cn(fieldLook, 'block', className)} {...props} />,
);
Textarea.displayName = 'Textarea';

/** The browser's own list, which is the easiest one to use on a phone. Pass <option>s. */
const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <span className={cn('relative block w-full min-w-0', className)}>
      <select ref={ref} className={cn(fieldLook, 'appearance-none truncate pr-10')} {...props}>
        {children}
      </select>
      <ChevronDown size={20} strokeWidth={1.5} className="pointer-events-none absolute right-3 top-3" aria-hidden />
    </span>
  ),
);
NativeSelect.displayName = 'NativeSelect';

export { Input, NativeSelect, Textarea };

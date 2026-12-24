import { cloneElement, isValidElement, useId } from 'react';
import { cn } from '../../lib/utils';

interface FieldProps {
  label: string;
  /** A sentence that says how to fix it. */
  error?: string | null | false;
  hint?: React.ReactNode;
  /** A smaller, grey label, for fields inside a card that already has a title. */
  quiet?: boolean;
  className?: string;
  /** One Input, NativeSelect, Textarea, AmountInput, AmountUnitInput or SelectTrigger: it gets its id and error state from here. */
  children: React.ReactElement;
}

/** A label above a field, with a hint or an error below. */
export function Field({ label, error, hint, quiet, className, children }: FieldProps) {
  const id = useId();
  if (!isValidElement<Record<string, unknown>>(children)) return null;
  const field = (children.props.id as string | undefined) ?? id;
  const note = error || hint;
  return (
    <div className={cn('flex min-w-0 flex-col', quiet ? 'gap-1' : 'gap-2', className)}>
      <label htmlFor={field} className={quiet ? 'type-small text-text-tertiary' : 'type-label'}>
        {label}
      </label>
      {cloneElement(children, {
        id: field,
        'aria-invalid': error ? true : children.props['aria-invalid'],
        'aria-describedby': note ? `${field}-note` : undefined,
      })}
      {note && (
        <p id={`${field}-note`} role={error ? 'alert' : undefined} className={cn('type-small', error ? 'text-error' : 'text-text-tertiary')}>
          {note}
        </p>
      )}
    </div>
  );
}

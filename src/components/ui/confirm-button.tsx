import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ConfirmButtonProps {
  label?: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}

/** Destructive button that asks for a second click instead of opening a dialog. */
export function ConfirmButton({ label = 'Delete', onConfirm, disabled, className }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      aria-label={armed ? 'Click again to delete' : label || 'Delete'}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) onConfirm();
        setArmed(!armed);
      }}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-[510] rounded-radius-md border transition-colors disabled:opacity-50',
        armed
          ? 'border-error text-error'
          : 'border-border-default text-text-tertiary hover:text-error hover:border-border-hover',
        className,
      )}
    >
      <Trash2 size={14} aria-hidden />
      {armed ? 'Click again to delete' : label}
    </button>
  );
}

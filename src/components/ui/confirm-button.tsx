import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Button } from './button';

interface ConfirmButtonProps {
  label?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  /** Red only once armed: for a small button that would shout beside every line. */
  quiet?: boolean;
  className?: string;
}

/** Destructive button that asks for a second click instead of opening a dialog. Leaving it, or Escape, cancels. */
export function ConfirmButton({ label = t('Delete'), confirmLabel = t('Click again to delete'), onConfirm, disabled, quiet, className }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  return (
    <>
      <Button
        variant={quiet && !armed ? 'secondary' : 'danger'}
        aria-label={armed ? confirmLabel : label || t('Delete')}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (armed) onConfirm();
          // Safari does not focus a clicked button, and leaving it is what cancels.
          else e.currentTarget.focus();
          setArmed(!armed);
        }}
        onBlur={() => setArmed(false)}
        onKeyDown={(e) => e.key === 'Escape' && setArmed(false)}
        className={cn(armed && !quiet && 'bg-error-soft', className)}
      >
        <Trash2 size={20} strokeWidth={1.5} aria-hidden />
        {armed ? confirmLabel : label}
      </Button>
      <span role="status" className="sr-only">
        {armed && confirmLabel}
      </span>
    </>
  );
}

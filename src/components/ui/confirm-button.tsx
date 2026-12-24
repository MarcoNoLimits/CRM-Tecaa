import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { t } from '../../lib/i18n';
import { Button } from './button';

interface ConfirmButtonProps {
  label?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}

/** Destructive button that asks for a second click instead of opening a dialog. */
export function ConfirmButton({ label = t('Delete'), confirmLabel = t('Click again to delete'), onConfirm, disabled, className }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <Button
      variant={armed ? 'danger' : 'secondary'}
      aria-label={armed ? confirmLabel : label || t('Delete')}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) onConfirm();
        setArmed(!armed);
      }}
      className={className}
    >
      <Trash2 size={20} strokeWidth={1.5} aria-hidden />
      {armed ? confirmLabel : label}
    </Button>
  );
}

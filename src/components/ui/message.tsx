import { cn } from '../../lib/utils';

const TONES = {
  success: 'bg-accent-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
};

/** A pale block: say what happened, then what to do. Errors are read out by screen readers at once. */
export function Message({
  tone,
  className,
  children,
}: {
  tone: keyof typeof TONES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('px-4 py-3', TONES[tone], className)}>
      {children}
    </div>
  );
}

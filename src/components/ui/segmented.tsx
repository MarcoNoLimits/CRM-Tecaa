import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SegmentedProps<T extends string> {
  /** Read out by screen readers: what is being chosen. */
  label: string;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon; disabled?: boolean }>;
  value: T | null;
  onChange: (value: T) => void;
  /** Boxes per row. Left out, all on one row, wrapping when a box would be under 116px. */
  columns?: number;
  className?: string;
}

/** Joined boxes to choose between 2 to 8 things. */
export function Segmented<T extends string>({ label, options, value, onChange, columns, className }: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('grid pl-px pt-px', className)}
      style={{ gridTemplateColumns: columns ? `repeat(${columns}, minmax(0, 1fr))` : 'repeat(auto-fit, minmax(116px, 1fr))' }}
    >
      {options.map(({ value: option, label: name, icon: Icon, disabled }) => {
        const on = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn(
              // Boxes overlap by their border, so neighbours share one line.
              'relative -ml-px -mt-px flex min-h-12 items-center justify-center gap-2 border px-2 py-1 text-center text-sm transition-colors',
              'focus-visible:z-20 disabled:cursor-not-allowed disabled:bg-bg-surface-2 disabled:text-text-tertiary',
              on
                ? 'z-10 border-accent bg-accent-soft font-semibold text-accent'
                : 'border-border-strong bg-bg-surface text-text-primary hover:bg-bg-surface-2',
            )}
          >
            {Icon && <Icon size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />}
            {name}
          </button>
        );
      })}
    </div>
  );
}

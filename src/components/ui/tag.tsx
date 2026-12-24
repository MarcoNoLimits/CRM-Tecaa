import { cn } from '../../lib/utils';

export type Tone = 'green' | 'amber' | 'red' | 'purple' | 'grey';

const TONES: Record<Tone, string> = {
  green: 'bg-accent-soft text-success',
  amber: 'bg-warning-soft text-warning',
  red: 'bg-error-soft text-error',
  purple: 'bg-people-soft text-people',
  grey: 'bg-bg-surface-2 text-text-tertiary',
};

/** A status: always a word, on its pale tint. Green is money and stock, purple is people. */
export function Tag({ tone, className, children }: { tone: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-block whitespace-nowrap rounded-radius-sm px-2 py-0.5 text-sm font-normal leading-5', TONES[tone], className)}>
      {children}
    </span>
  );
}

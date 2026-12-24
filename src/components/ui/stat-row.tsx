import { cn } from '../../lib/utils';

export interface Stat {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  /** The one big amount of the screen: white on green. At most one. */
  main?: boolean;
  tone?: 'error';
}

/** The figures at the top of a screen: one big one at most, then two or three smaller. */
export function StatRow({ label, stats }: { label: string; stats: Stat[] }) {
  return (
    <section aria-label={label} className="flex flex-wrap border-l border-t border-border-default">
      {stats.map(({ label: name, value, detail, main, tone }) => (
        <div
          key={name}
          className={cn(
            'flex min-w-0 flex-col gap-2 border-b border-r p-4 sm:p-6',
            main ? 'flex-[2_1_320px] border-accent bg-accent text-on-accent' : 'flex-[1_1_220px] border-border-default',
          )}
        >
          <span>{name}</span>
          <span
            className={cn(
              main ? 'type-amount' : 'type-title',
              // Millions would not fit a phone at the full size.
              main && typeof value === 'string' && value.length > 13 && 'max-sm:[font:700_32px/40px_var(--font-display)]',
              tone === 'error' && 'text-error',
            )}
          >
            {value}
          </span>
          {detail && <span className={cn('type-small', !main && 'text-text-tertiary')}>{detail}</span>}
        </div>
      ))}
    </section>
  );
}

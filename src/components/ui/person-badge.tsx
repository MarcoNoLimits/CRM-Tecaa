import { cn } from '../../lib/utils';

export const initials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};

/** A person's initials, purple on pale purple. Always beside the name, so screen readers skip it. */
export function PersonBadge({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('flex size-10 shrink-0 items-center justify-center bg-people-soft text-sm font-semibold text-people', className)}
    >
      {initials(name)}
    </span>
  );
}

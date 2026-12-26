import { useLayoutEffect, useRef, useState } from 'react';
import { formatNumber } from '../../lib/format';
import { cn } from '../../lib/utils';

export interface Bar {
  /** Short name under the bar: 'Lun.' */
  label: string;
  value: number;
  /** Shown when the bar is chosen, and read by screen readers: 'Hier : 286 000 FCFA, 21 ventes' */
  detail: string;
}

/** Vertical bars. Hover, focus or tap one to read its detail; the last one is chosen at first. */
export function BarChart({ title, bars }: { title: string; bars: Bar[] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const at = Math.min(chosen ?? bars.length - 1, bars.length - 1);
  const top = Math.max(1, ...bars.map((bar) => bar.value));
  const millions = top >= 1_000_000;
  /** 1 104 000 is written 1,1 M above its bar; the detail has the full amount. */
  const short = (value: number) => (millions ? `${formatNumber(Math.round(value / 10_000) / 100)}\u00a0M` : formatNumber(value));
  // When the bars don't all fit, start on the latest ones.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, []);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="type-label">{title}</h3>
        <p className="type-small text-text-tertiary" aria-live="polite">
          {bars[at]?.detail}
        </p>
      </div>
      <div ref={box} className="overflow-x-auto">
        {/* A week fits on a phone: there, only the chosen bar has its amount above it. */}
        <div
          className="grid grid-flow-col auto-cols-[minmax(40px,1fr)] sm:auto-cols-[minmax(56px,1fr)]"
        >
          {bars.map((bar, i) => (
            <button
              key={bar.label}
              type="button"
              aria-label={bar.detail}
              aria-pressed={i === at}
              onClick={() => setChosen(i)}
              onMouseEnter={() => setChosen(i)}
              onFocus={() => setChosen(i)}
              className="flex flex-col items-center focus-visible:-outline-offset-2"
            >
              <span className="flex h-[208px] w-full flex-col items-center justify-end gap-1.5 border-b border-border-strong">
                <span
                  className={cn(
                    'type-mono',
                    i !== at && 'text-text-tertiary',
                    i !== at && 'max-sm:hidden',
                    i === 0 && 'max-sm:self-start',
                    i === bars.length - 1 && 'max-sm:self-end',
                  )}
                >{short(bar.value)}</span>
                <span
                  className={cn('w-6 transition-colors', i === at ? 'bg-accent' : 'bg-chart')}
                  style={{ height: Math.round((bar.value / top) * 172) }}
                />
              </span>
              <span className={cn('type-small mt-2', i === at ? 'font-semibold' : 'text-text-tertiary')}>{bar.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Horizontal bars with a name and a value: best sellers. */
export function BarList({ items }: { items: Array<{ label: string; value: number }> }) {
  const top = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="flex flex-col gap-5">
      {items.map((item) => (
        <li key={item.label} className="flex flex-col gap-1">
          <span className="flex justify-between gap-3">
            <span className="type-small min-w-0 truncate">{item.label}</span>
            <span className="type-mono">{formatNumber(item.value)}</span>
          </span>
          <span aria-hidden className="block h-3 bg-accent" style={{ width: `${Math.max(0, (item.value / top) * 100)}%` }} />
        </li>
      ))}
    </ul>
  );
}

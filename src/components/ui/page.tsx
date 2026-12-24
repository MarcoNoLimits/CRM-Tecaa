import { Children, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

/** The padding and rhythm of every screen: 32/40, or 16 on a phone. */
export function Page({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex flex-col gap-6 px-4 pb-10 pt-6 sm:gap-8 sm:px-10 sm:pt-8', className)}>{children}</div>;
}

interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** The screen this one belongs to. */
  back?: { to: string; label: string };
  /** Buttons on the right; at most one of them green. On a phone it comes first, on its own row. */
  children?: React.ReactNode;
}

export function PageHeader({ title, subtitle, back, children }: PageHeaderProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The browser tab says which screen it is.
  useEffect(() => {
    if (heading.current?.textContent) document.title = `${heading.current.textContent} · CRM Tecaa`;
  });
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="link type-small -my-3 inline-block py-3">
            {back.label}
          </Link>
        )}
        <h1 ref={heading} className="type-title break-words">{title}</h1>
        {subtitle && <p className="type-small text-text-tertiary">{subtitle}</p>}
      </div>
      {children && <div className={cn('flex flex-wrap gap-3', Children.toArray(children).length > 1 && PHONE_BUTTONS)}>{children}</div>}
    </header>
  );
}

const PHONE_BUTTONS = cn(
  'max-sm:w-full max-sm:[&>*]:flex-auto',
  'max-sm:[&>.bg-accent]:order-first max-sm:[&>.bg-accent]:basis-full',
  'max-sm:[&>:not(.bg-accent)]:px-3 max-sm:[&>:not(.bg-accent)]:text-sm',
);

interface WithPanelProps {
  panel: React.ReactNode;
  panelLabel: string;
  panelClassName?: string;
  children: React.ReactNode;
}

/** Work on the left, summary and main button in a 320px panel on the right. The panel drops below when there is no room. */
export function WithPanel({ panel, panelLabel, panelClassName, children }: WithPanelProps) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_min(480px,100%)] flex-col gap-6">{children}</div>
      <aside aria-label={panelLabel} className={cn('flex min-w-0 flex-[1_1_min(320px,100%)] flex-col gap-5 border p-4 sm:p-6', panelClassName)}>
        {panel}
      </aside>
    </div>
  );
}

/** A titled part of a screen. */
export function Section({ title, action, className, children }: { title: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="type-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A bordered box around a wide table, which scrolls sideways inside it and shows when there is more on the right. Put a <table className="data-table"> in it. */
export function TableBox({ label, minWidth = 620, children }: { label: string; minWidth?: number; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  const look = () => {
    // A last scroll can be told once the table is gone.
    if (!box.current) return;
    const { scrollLeft, clientWidth, scrollWidth } = box.current;
    setMore(scrollLeft + clientWidth < scrollWidth - 1);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: look only reads the box
  useEffect(() => {
    const sizes = new ResizeObserver(look);
    sizes.observe(box.current!);
    sizes.observe(box.current!.firstElementChild!);
    return () => sizes.disconnect();
  }, []);
  return (
    <div className="relative min-w-0">
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls must be reachable with the keyboard */}
      <section ref={box} aria-label={label} tabIndex={0} onScroll={look} className="overflow-x-auto border">
        <div style={{ minWidth }}>{children}</div>
      </section>
      {more && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-8 border-r border-border-strong bg-gradient-to-l from-bg-surface print:hidden"
        />
      )}
    </div>
  );
}

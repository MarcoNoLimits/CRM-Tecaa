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
  /** Buttons on the right; at most one of them green. */
  children?: React.ReactNode;
}

export function PageHeader({ title, subtitle, back, children }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="link type-small -my-3 inline-block py-3">
            {back.label}
          </Link>
        )}
        <h1 className="type-title break-words">{title}</h1>
        {subtitle && <p className="type-small text-text-tertiary">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

/** Work on the left, summary and main button in a 320px panel on the right. The panel drops below when there is no room. */
export function WithPanel({ panel, panelLabel, children }: { panel: React.ReactNode; panelLabel: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_min(480px,100%)] flex-col gap-6">{children}</div>
      <aside aria-label={panelLabel} className="flex min-w-0 flex-[1_1_min(320px,100%)] flex-col gap-5 border p-4 sm:p-6">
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

/** A bordered box around a wide table, which scrolls sideways inside it. Put a <table className="data-table"> in it. */
export function TableBox({ label, minWidth = 620, children }: { label: string; minWidth?: number; children: React.ReactNode }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls must be reachable with the keyboard
    <section aria-label={label} tabIndex={0} className="overflow-x-auto border">
      <div style={{ minWidth }}>{children}</div>
    </section>
  );
}

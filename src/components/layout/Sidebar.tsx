import {
  Activity,
  BarChart3,
  Box,
  Building2,
  FileText,
  Home,
  Kanban,
  ListChecks,
  type LucideIcon,
  Menu,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';

type Item = { icon: LucideIcon; label: string; path: string };

const EVERYDAY: Item[] = [
  { icon: Home, label: 'Today', path: '/dashboard' },
  { icon: ShoppingCart, label: 'Sell', path: '/till' },
  { icon: Box, label: 'Products', path: '/products' },
  { icon: FileText, label: 'Invoices', path: '/documents' },
];
const MAIN: Item[] = [
  ...EVERYDAY,
  { icon: Users, label: 'Customers', path: '/contacts' },
  { icon: Kanban, label: 'Leads', path: '/pipeline' },
  { icon: Truck, label: 'Restock', path: '/restock' },
  { icon: BarChart3, label: 'Reports', path: '/reports' },
];
const MORE: Item[] = [
  { icon: Building2, label: 'Companies', path: '/companies' },
  { icon: ListChecks, label: 'Tasks', path: '/tasks' },
  { icon: Activity, label: 'Activities', path: '/activities' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const inTabs = EVERYDAY.some((item) => pathname.startsWith(item.path));

  // biome-ignore lint/correctness/useExhaustiveDependencies: going to another page closes the menu
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <>
      <aside
        id="menu"
        className={cn(
          'z-40 w-[232px] shrink-0 flex-col gap-8 overflow-y-auto border-r bg-bg-panel px-4 pb-6 pt-6',
          'lg:flex',
          open ? 'fixed inset-y-0 left-0 top-1 flex pb-24' : 'hidden',
        )}
      >
        <NavLink to="/dashboard" className="self-start px-3">
          <img src="/tecaa.svg" alt="TECAA CRM" className="h-auto w-[148px]" />
        </NavLink>
        <nav aria-label={t('Main menu')} className="flex flex-1 flex-col gap-1">
          {MAIN.map((item) => (
            <SideLink key={item.path} {...item} />
          ))}
          <div className="mt-4 flex flex-col gap-1 border-t pt-4">
            {MORE.map((item) => (
              <SideLink key={item.path} {...item} quiet />
            ))}
          </div>
        </nav>
      </aside>
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('Close menu')}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Phones: the four everyday screens, plus everything else behind Menu */}
      <nav
        aria-label={t('Everyday screens')}
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t bg-bg-surface lg:hidden print:hidden"
      >
        {EVERYDAY.map(({ icon: Icon, label, path }) => (
          <NavLink key={path} to={path} className={({ isActive }) => tab(isActive && !open)}>
            <Icon size={20} strokeWidth={1.5} aria-hidden />
            <span>{t(label)}</span>
          </NavLink>
        ))}
        <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className={tab(open || !inTabs)}>
          {open ? <X size={20} strokeWidth={1.5} aria-hidden /> : <Menu size={20} strokeWidth={1.5} aria-hidden />}
          <span>{t('Menu')}</span>
        </button>
      </nav>
    </>
  );
}

const tab = (active: boolean) =>
  cn(
    'flex min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-4 focus-visible:-outline-offset-2',
    active ? 'bg-accent-soft font-semibold text-accent hover:text-accent' : 'text-text-primary hover:text-text-primary',
  );

function SideLink({ icon: Icon, label, path, quiet }: Item & { quiet?: boolean }) {
  return (
    <NavLink
      to={path}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 px-3 py-2.5 transition-colors',
          quiet && 'text-sm',
          isActive
            ? 'bg-accent-soft font-semibold text-accent hover:text-accent'
            : cn('hover:bg-bg-hover hover:text-text-primary', quiet ? 'text-text-tertiary' : 'text-text-primary'),
        )
      }
    >
      <Icon size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
      {t(label)}
    </NavLink>
  );
}

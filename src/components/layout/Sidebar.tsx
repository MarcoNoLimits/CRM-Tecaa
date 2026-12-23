import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckSquare,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  Store,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';

type Item = { icon: LucideIcon; label: string; path: string };

const HOME: Item = { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' };
const TILL: Item = { icon: Store, label: 'Till', path: '/till' };
const DOCUMENTS: Item = { icon: FileText, label: 'Documents', path: '/documents' };
const PRODUCTS: Item = { icon: Package, label: 'Products', path: '/products' };

const GROUPS: Array<{ title?: string; items: Item[] }> = [
  { items: [HOME] },
  { title: 'Sell', items: [TILL, DOCUMENTS, PRODUCTS] },
  {
    title: 'Customers',
    items: [
      { icon: Users, label: 'Customers', path: '/contacts' },
      { icon: Building2, label: 'Companies', path: '/companies' },
      { icon: TrendingUp, label: 'Leads', path: '/pipeline' },
    ],
  },
  {
    title: 'Follow up',
    items: [
      { icon: CheckSquare, label: 'Tasks', path: '/tasks' },
      { icon: Activity, label: 'Activities', path: '/activities' },
    ],
  },
];

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const inTabs = [HOME, TILL, DOCUMENTS, PRODUCTS].some((item) => pathname.startsWith(item.path));

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-60 flex flex-col bg-bg-panel border-r border-border-default transition-transform duration-200',
          'lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full invisible lg:visible',
        )}
      >
        <div className="px-6 h-16 flex items-center shrink-0 border-b border-border-default">
          <p className="text-lg font-[590] text-text-primary">CRM Tecaa</p>
        </div>
        <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
          {GROUPS.map(({ title, items }) => (
            <div key={title ?? 'home'} className="space-y-1">
              {title && <p className="px-3 pb-1 text-xs text-text-tertiary">{t(title)}</p>}
              {items.map((item) => (
                <SideLink key={item.path} item={item} onClick={() => setOpen(false)} />
              ))}
            </div>
          ))}
        </nav>
        <div className="p-3 pb-20 lg:pb-3 border-t border-border-default">
          <SideLink item={{ icon: Settings, label: 'Settings', path: '/settings' }} onClick={() => setOpen(false)} />
        </div>
      </aside>
      {open && (
        <button
          type="button"
          aria-label={t('Close menu')}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Phones: the four everyday screens, plus everything else behind Menu */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-16 grid grid-cols-5 bg-bg-panel border-t border-border-default">
        {[HOME, TILL, DOCUMENTS, PRODUCTS].map(({ icon: Icon, label, path }) => (
          <NavLink key={path} to={path} onClick={() => setOpen(false)} className={({ isActive }) => tab(isActive && !open)}>
            <Icon size={20} />
            <span>{t(label)}</span>
          </NavLink>
        ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={tab(open || !inTabs)}>
          {open ? <X size={20} /> : <Menu size={20} />}
          <span>{t('Menu')}</span>
        </button>
      </nav>
    </>
  );
}

const tab = (active: boolean) =>
  cn(
    'flex flex-col items-center justify-center gap-1 text-[11px] font-[510] transition-colors',
    active ? 'text-accent-hover' : 'text-text-tertiary',
  );

function SideLink({ item: { icon: Icon, label, path }, onClick }: { item: Item; onClick: () => void }) {
  return (
    <NavLink
      to={path}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 px-3 py-2 rounded-radius-md text-sm font-[510] transition-colors',
          isActive
            ? 'bg-bg-surface-2 text-text-primary hover:text-text-primary'
            : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary',
        )
      }
    >
      <Icon size={17} />
      {t(label)}
    </NavLink>
  );
}

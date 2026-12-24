import { LogOut, Search } from 'lucide-react';
import { useAuth } from '../../hooks/use-auth';
import { t } from '../../lib/i18n';
import { useUIStore } from '../../stores/ui-store';
import { PersonBadge } from '../ui/person-badge';

export function Topbar() {
  const { user, signOut } = useAuth();
  const { setCommandPaletteOpen } = useUIStore();
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email || '';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4 sm:px-10 print:hidden">
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="-ml-3 flex min-h-11 min-w-0 items-center gap-2 px-3 text-sm text-text-tertiary hover:bg-bg-hover"
      >
        <Search size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
        <span className="truncate">{t('Search')}</span>
        <kbd className="type-mono hidden lg:inline">Ctrl K</kbd>
      </button>
      <div className="flex min-w-0 items-center gap-2">
        <PersonBadge name={name || 'T'} className="size-8 text-xs" />
        <span className="type-small hidden max-w-48 truncate sm:block">{name}</span>
        <button
          type="button"
          onClick={() => signOut()}
          aria-label={t('Sign out')}
          title={t('Sign out')}
          className="flex size-11 shrink-0 items-center justify-center hover:bg-bg-hover"
        >
          <LogOut size={20} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
    </header>
  );
}

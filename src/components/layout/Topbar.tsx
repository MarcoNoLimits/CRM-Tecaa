import { LogOut, Search } from 'lucide-react';
import { t } from '../../lib/i18n';
import { useAuthStore } from '../../stores/auth-store';
import { useUIStore } from '../../stores/ui-store';
import { Message } from '../ui/message';
import { PersonBadge } from '../ui/person-badge';
import { useSignOut } from './use-sign-out';

export function Topbar() {
  const user = useAuthStore((state) => state.user);
  const setCommandPaletteOpen = useUIStore((state) => state.setCommandPaletteOpen);
  const { signOut, isBusy, failed } = useSignOut();
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email || '';

  return (
    <header className="shrink-0 border-b print:hidden">
      <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-10">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={() => setCommandPaletteOpen(true)}
          className="-ml-3 flex min-h-11 min-w-0 items-center gap-2 px-3 text-sm text-text-tertiary hover:bg-bg-hover"
        >
          <Search size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
          <span className="truncate">{t('Search')}</span>
          <kbd aria-hidden className="type-mono hidden lg:inline">
            Ctrl K
          </kbd>
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <PersonBadge name={name || 'T'} className="size-8 text-xs" />
          <span className="type-small hidden max-w-48 truncate sm:block">{name}</span>
          <button
            type="button"
            onClick={signOut}
            disabled={isBusy}
            aria-label={t('Sign out')}
            title={t('Sign out')}
            className="flex size-11 shrink-0 items-center justify-center hover:bg-bg-hover"
          >
            <LogOut size={20} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
      </div>
      {failed && (
        <Message tone="error" className="type-small sm:px-10">
          {t("You're still signed in. Check your connection, then try again.")}
        </Message>
      )}
    </header>
  );
}

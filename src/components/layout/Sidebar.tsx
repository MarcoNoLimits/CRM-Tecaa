import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { EVERYDAY, MAIN, type MenuItem, MORE } from './menu';

/** Where the menu is always on the page (`lg`), the phone's one must not stay open over it. */
const WIDE = '(min-width: 1024px)';

export function Sidebar() {
  return (
    <>
      <aside className="hidden w-[233px] shrink-0 overflow-y-auto border-r bg-bg-panel lg:block print:hidden">
        <MenuLinks />
      </aside>
      <PhoneBar />
    </>
  );
}

/** Phones: the four everyday screens, plus everything else behind Menu. */
function PhoneBar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const inTabs = EVERYDAY.some((item) => pathname.startsWith(item.path));

  // biome-ignore lint/correctness/useExhaustiveDependencies: going to another page closes the menu
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const wide = window.matchMedia(WIDE);
    const close = () => setOpen(false);
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  return (
    <nav
      aria-label={t('Everyday screens')}
      className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t bg-bg-surface lg:hidden print:hidden"
    >
      {EVERYDAY.map(({ icon: Icon, label, path }) => (
        <NavLink key={path} to={path} className={({ isActive }) => tab(isActive)}>
          <Icon size={20} strokeWidth={1.5} aria-hidden />
          <span>{t(label)}</span>
        </NavLink>
      ))}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className={tab(!inTabs)}>
          <Menu size={20} strokeWidth={1.5} aria-hidden />
          <span>{t('Menu')}</span>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 w-[280px] max-w-full overflow-y-auto overscroll-contain bg-bg-panel"
          >
            <Dialog.Title className="sr-only">{t('Menu')}</Dialog.Title>
            <MenuLinks onChoose={() => setOpen(false)} />
            <Dialog.Close
              aria-label={t('Close menu')}
              className="absolute right-2 top-4 flex size-11 items-center justify-center hover:bg-bg-surface-2"
            >
              <X size={20} strokeWidth={1.5} aria-hidden />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}

const tab = (active: boolean) =>
  cn(
    'flex min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-4 focus-visible:-outline-offset-2',
    active ? 'bg-accent-soft font-semibold text-accent hover:text-accent' : 'text-text-primary hover:text-text-primary',
  );

/** `onChoose` also runs for the page already on screen, which changes no address. */
function MenuLinks({ onChoose }: { onChoose?: () => void }) {
  return (
    <div className="flex flex-col gap-8 px-4 py-6">
      <Link to="/dashboard" onClick={onChoose} className="self-start px-3 py-2">
        <img src="/tecaa.svg" alt="TECAA CRM" className="h-auto w-[148px]" />
      </Link>
      <nav aria-label={t('Main menu')} className="flex flex-col gap-1">
        {MAIN.map((item) => (
          <SideLink key={item.path} {...item} onClick={onChoose} />
        ))}
        <div className="mt-4 flex flex-col gap-1 border-t pt-4">
          {MORE.map((item) => (
            <SideLink key={item.path} {...item} quiet onClick={onChoose} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function SideLink({ icon: Icon, label, path, quiet, onClick }: MenuItem & { quiet?: boolean; onClick?: () => void }) {
  return (
    <NavLink
      to={path}
      onClick={onClick}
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

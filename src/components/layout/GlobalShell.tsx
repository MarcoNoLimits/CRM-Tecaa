import { useEffect } from 'react';
import { useUIStore } from '../../stores/ui-store';
import { LogActivityDialog } from '../activities/log-activity-dialog';
import { CompanyDrawer } from '../companies/company-drawer';
import { ContactDrawer } from '../contacts/contact-drawer';
import { DealPanel } from '../pipeline/deal-panel';
import { TaskDrawer } from '../tasks/task-drawer';
import { CommandPalette } from '../ui/command';
import { shortcutFor, somethingIsOpen } from './shortcuts';

/** The search, the forms that open over any screen, and their keyboard shortcuts. */
export function GlobalShell() {
  const { activeDrawer, drawerEntityId, openDrawer, closeDrawer, setCommandPaletteOpen } = useUIStore();

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const shortcut = shortcutFor(event);
      if (!shortcut) return;
      event.preventDefault();
      if (shortcut !== 'search') openDrawer(shortcut);
      else if (useUIStore.getState().commandPaletteOpen) setCommandPaletteOpen(false);
      else if (!somethingIsOpen()) setCommandPaletteOpen(true);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [openDrawer, setCommandPaletteOpen]);

  const form = (type: NonNullable<typeof activeDrawer>) => ({
    open: activeDrawer === type,
    onClose: closeDrawer,
    entityId: activeDrawer === type ? drawerEntityId : null,
  });
  const { entityId: _, ...activity } = form('activity');

  return (
    <>
      <CommandPalette />
      <ContactDrawer {...form('contact')} />
      <CompanyDrawer {...form('company')} />
      <DealPanel {...form('deal')} />
      <TaskDrawer {...form('task')} />
      <LogActivityDialog {...activity} />
    </>
  );
}

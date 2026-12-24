export const SHORTCUTS = { c: 'contact', d: 'deal', t: 'task', a: 'activity' } as const;

const BUSY = '[role=dialog], [role=menu], [role=listbox]';

/** Barcode readers type every character within a few milliseconds, a person does not. */
const ALONE = 250;

/** What a key pressed anywhere on the page opens: the search, one of the forms, or nothing. */
export function shortcutFor(event: KeyboardEvent): 'search' | (typeof SHORTCUTS)[keyof typeof SHORTCUTS] | null {
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'k') return 'search';
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return null;
  const target = event.target as HTMLElement | null;
  if (target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable=false])')) return null;
  // At the till every letter belongs to the search field.
  if (window.location.pathname.startsWith('/till')) return null;
  if (somethingIsOpen()) return null;
  return SHORTCUTS[key as keyof typeof SHORTCUTS] ?? null;
}

/** A panel, a menu or a list is waiting for an answer. */
export const somethingIsOpen = () => document.querySelector(BUSY) !== null;

/**
 * Calls `open` for each shortcut, and returns how to stop. A letter counts only when no other key is pressed
 * just before or after it, so a barcode reader can never open a form.
 */
export function onShortcut(open: (shortcut: NonNullable<ReturnType<typeof shortcutFor>>) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  const press = (event: KeyboardEvent) => {
    // Readers press Shift before a capital.
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key)) return;
    clearTimeout(timer);
    const alone = Date.now() - last >= ALONE;
    last = Date.now();
    const shortcut = shortcutFor(event);
    if (shortcut === 'search') {
      event.preventDefault();
      open(shortcut);
    } else if (shortcut && alone) {
      timer = setTimeout(() => !somethingIsOpen() && open(shortcut), ALONE);
    }
  };
  // Before the page's own handlers, so a key they stop is counted too.
  window.addEventListener('keydown', press, true);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('keydown', press, true);
  };
}

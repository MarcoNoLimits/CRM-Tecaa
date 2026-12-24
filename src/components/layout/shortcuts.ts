export const SHORTCUTS = { c: 'contact', d: 'deal', t: 'task', a: 'activity' } as const;

const BUSY = '[role=dialog], [role=menu], [role=listbox]';

/** What a key pressed anywhere on the page opens: the search, one of the forms, or nothing. */
export function shortcutFor(event: KeyboardEvent): 'search' | (typeof SHORTCUTS)[keyof typeof SHORTCUTS] | null {
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'k') return 'search';
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return null;
  const target = event.target as HTMLElement | null;
  if (target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable=false])')) return null;
  if (somethingIsOpen()) return null;
  return SHORTCUTS[key as keyof typeof SHORTCUTS] ?? null;
}

/** A panel, a menu or a list is waiting for an answer. */
export const somethingIsOpen = () => document.querySelector(BUSY) !== null;

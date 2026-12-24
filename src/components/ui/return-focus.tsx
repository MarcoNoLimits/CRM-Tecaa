import { useRef, useState } from 'react';

const DIALOG = '[role=dialog]';

/**
 * Radix gives the focus back only to its own trigger, and most of our panels are opened from
 * elsewhere (a row, a shortcut, the search). This remembers what had the focus before the panel.
 * Render `remember` inside the panel and pass `onCloseAutoFocus` to it.
 */
export function useReturnFocus() {
  const opener = useRef<Element | null>(null);
  return {
    remember: <RememberFocus opener={opener} />,
    onCloseAutoFocus: (event: Event) => {
      const target = opener.current;
      if (!target || target === document.body) {
        // Once Radix has tried its own trigger.
        queueMicrotask(focusPage);
        return;
      }
      event.preventDefault();
      // Another panel opened in the meantime: the focus is already where it should be.
      if (document.querySelector(DIALOG) && !target.closest(DIALOG)) return;
      if (target.isConnected) (target as HTMLElement).focus();
      else focusPage();
    },
  };
}

/** For when what had the focus is gone. Leaves a field that took the focus by itself alone. */
export function focusPage() {
  if (document.activeElement === document.body) document.getElementById('content')?.focus();
}

function RememberFocus({ opener }: { opener: React.MutableRefObject<Element | null> }) {
  // While rendering, because the panel takes the focus as soon as it is on the page.
  useState(() => {
    opener.current = document.activeElement;
  });
  return null;
}

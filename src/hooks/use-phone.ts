import { useSyncExternalStore } from 'react';

function mediaHook(text: string) {
  const query = window.matchMedia(text);
  const subscribe = (changed: () => void) => {
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  };
  return () => useSyncExternalStore(subscribe, () => query.matches);
}

/** Tailwind's sm: below it a table shows its most useful columns first. */
export const usePhone = mediaHook('(max-width: 639px)');
/** Tailwind's lg: from there two columns fit side by side. */
export const useWide = mediaHook('(min-width: 1024px)');

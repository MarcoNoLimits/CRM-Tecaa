import { useSyncExternalStore } from 'react';

/** Tailwind's sm: below it a table shows its most useful columns first. */
const query = window.matchMedia('(max-width: 639px)');

const subscribe = (changed: () => void) => {
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

export const usePhone = () => useSyncExternalStore(subscribe, () => query.matches);

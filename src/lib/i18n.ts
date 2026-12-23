import { create } from 'zustand';
import { fr } from './locales/fr';

export type Language = 'fr' | 'en';
const KEY = 'crm-language';

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    // Storage is unavailable; use the browser's language.
  }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export const useLanguageStore = create<{ language: Language; setLanguage: (language: Language) => void }>((set) => ({
  language: initialLanguage(),
  setLanguage: (language) => {
    try {
      localStorage.setItem(KEY, language);
    } catch {
      // The choice lasts until the page is closed.
    }
    set({ language });
  },
}));

export const getLanguage = () => useLanguageStore.getState().language;

/**
 * Translates an English string. English text is the key, so a missing translation
 * shows English. `{name}` placeholders are filled from `values`; "one|many" picks
 * a form from `values.count`.
 */
export function t(text: string, values?: Record<string, string | number>): string {
  let result = getLanguage() === 'fr' ? (fr[text] ?? text) : text;
  if (values && 'count' in values && result.includes('|')) {
    const [one, many] = result.split('|');
    const count = Number(values.count);
    result = (getLanguage() === 'fr' ? count < 2 : count === 1) ? one : many;
  }
  return values ? result.replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match)) : result;
}

import { useEffect, useRef } from 'react';
import { DEMO_DATA_KEY, isDemo } from '../../lib/demo/mode';
import { type Language, t, useLanguageStore } from '../../lib/i18n';
import { Segmented } from '../ui';

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

/** Set while the page starts again in the other language, to come back to the same button. */
const CHANGED = 'crm-language-changed';
let reloading = false;

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguageStore();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reloading || !sessionStorage.getItem(CHANGED)) return;
    sessionStorage.removeItem(CHANGED);
    box.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
  }, []);
  return (
    <div ref={box}>
      <Segmented
        label={t('Language')}
        options={LANGUAGES}
        value={language}
        onChange={(next) => {
          if (next === language) return;
          sessionStorage.setItem(CHANGED, '1');
          reloading = isDemo;
          setLanguage(next);
          if (isDemo) {
            // The sample data is written in the visitor's language, so it starts again.
            sessionStorage.removeItem(DEMO_DATA_KEY);
            window.location.reload();
          }
        }}
        className="max-w-xs"
      />
    </div>
  );
}

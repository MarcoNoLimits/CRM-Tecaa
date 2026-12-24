import { DEMO_DATA_KEY, isDemo } from '../../lib/demo/mode';
import { type Language, t, useLanguageStore } from '../../lib/i18n';
import { Segmented } from '../ui';

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguageStore();
  return (
    <Segmented
      label={t('Language')}
      options={LANGUAGES}
      value={language}
      onChange={(next) => {
        if (next === language) return;
        setLanguage(next);
        if (isDemo) {
          // The sample data is written in the visitor's language, so it starts again.
          sessionStorage.removeItem(DEMO_DATA_KEY);
          window.location.reload();
        }
      }}
      className="max-w-xs"
    />
  );
}

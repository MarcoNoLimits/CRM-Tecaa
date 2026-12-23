import { exitDemo, isDemo, resetDemo } from '../../lib/demo/mode';
import { t } from '../../lib/i18n';

export function DemoBanner() {
  if (!isDemo) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 bg-bg-surface border-b border-border-default text-xs text-text-secondary">
      <span>{t('This is a demo with sample data. Change anything you like, nobody else sees it.')}</span>
      <span className="flex gap-4">
        <button type="button" onClick={resetDemo} className="font-[510] text-accent-hover hover:underline">
          {t('Start over')}
        </button>
        <button type="button" onClick={exitDemo} className="font-[510] text-accent-hover hover:underline">
          {t('Leave demo')}
        </button>
      </span>
    </div>
  );
}

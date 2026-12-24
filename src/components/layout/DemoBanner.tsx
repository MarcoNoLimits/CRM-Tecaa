import { exitDemo, isDemo, resetDemo } from '../../lib/demo/mode';
import { t } from '../../lib/i18n';

export function DemoBanner() {
  if (!isDemo) return null;
  const action = 'min-h-11 font-semibold text-accent underline-offset-2 hover:underline sm:min-h-8';
  return (
    <div className="type-small flex flex-wrap items-center gap-x-6 border-b bg-bg-panel px-4 py-1 sm:px-10 print:hidden">
      <span className="hidden sm:inline">{t('This is a demo with sample data. Change anything you like, nobody else sees it.')}</span>
      <span className="sm:hidden">{t('Demo')}</span>
      <span className="ml-auto flex gap-6">
        <button type="button" onClick={resetDemo} className={action}>
          {t('Start over')}
        </button>
        <button type="button" onClick={exitDemo} className={action}>
          {t('Leave demo')}
        </button>
      </span>
    </div>
  );
}

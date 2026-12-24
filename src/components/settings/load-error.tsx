import { t } from '../../lib/i18n';
import { Button, Message } from '../ui';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
      {t("Couldn't load this. Check your connection.")}
      <Button variant="secondary" onClick={onRetry}>
        {t('Try again')}
      </Button>
    </Message>
  );
}

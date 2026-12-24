import { t } from '../../lib/i18n';
import { Button, Message } from '../ui';

export function LoadError({ onRetry, children }: { onRetry: () => void; children: React.ReactNode }) {
  return (
    <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
      <span>{children}</span>
      <Button variant="secondary" size="sm" onClick={() => onRetry()}>
        {t('Try again')}
      </Button>
    </Message>
  );
}

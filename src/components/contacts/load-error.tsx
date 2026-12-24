import { t } from '../../lib/i18n';
import { Button, Message } from '../ui';

/** Says what could not be loaded, with one button to try again. */
export function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <Message tone="error" className="w-full">
        {text}
      </Message>
      <Button variant="secondary" onClick={onRetry}>
        {t('Try again')}
      </Button>
    </div>
  );
}

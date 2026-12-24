import { Check } from 'lucide-react';
import { t } from '../../lib/i18n';
import { Button, ButtonLink, Message } from '../ui';

export interface ImportResult {
  id: string;
  added: number;
  updated: number;
  /** Lines left aside because they had to be corrected. */
  skipped: number;
}

interface DoneStepProps {
  result: ImportResult;
  undoing: boolean;
  error: string | null;
  onUndo: () => void;
  onRestart: () => void;
}

export function DoneStep({ result: { added, updated, skipped }, undoing, error, onUndo, onRestart }: DoneStepProps) {
  const prices = t('{count} price updated|{count} prices updated', { count: updated });
  const details = [
    added > 0 && updated > 0 && prices,
    skipped > 0 && t('{count} line left aside|{count} lines left aside', { count: skipped }),
  ].filter(Boolean);
  return (
    <div className="flex max-w-[560px] flex-col gap-4">
      <Message tone="success" className="flex flex-col gap-2 p-6">
        <Check size={32} strokeWidth={1.5} aria-hidden />
        <p tabIndex={-1} data-focus-first className="type-title outline-none">{added > 0 ? t('{count} product added|{count} products added', { count: added }) : prices}</p>
        <p>{details.join(', ') || (added > 0 ? t('They are ready to be sold.') : t('The new prices apply to your next sales.'))}</p>
      </Message>
      {error && <Message tone="error">{error}</Message>}
      <ButtonLink to="/products">{t('See my products')}</ButtonLink>
      <Button variant="secondary" isLoading={undoing} onClick={onUndo}>
        {t('Undo the import')}
      </Button>
      <Button variant="ghost" disabled={undoing} onClick={onRestart}>
        {t('Add another list')}
      </Button>
    </div>
  );
}

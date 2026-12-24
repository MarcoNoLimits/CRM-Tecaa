import { Link } from 'react-router-dom';
import { SavedError } from '../../hooks/use-shop';
import { resendText } from '../../lib/error-text';
import { t } from '../../lib/i18n';
import { Message } from '../ui';

/** The document is there under this id: either only showing it failed, or something else was sent with the same id. */
export const alreadySaved = (error: unknown) =>
  error instanceof SavedError || (error as Error).message === 'This document was already saved with other contents';

/** Why a document was not saved, or a way to open it when it was. */
export function SaveError({ error, id, onOpen }: { error: Error; id: string; onOpen?: () => void }) {
  return (
    <Message tone="error">
      <p>{resendText(error)}</p>
      {alreadySaved(error) && (
        <Link to={`/documents/${id}`} onClick={onOpen} className="inline-block py-2.5 underline underline-offset-2 hover:text-text-primary">
          {t('Open the saved document')}
        </Link>
      )}
    </Message>
  );
}

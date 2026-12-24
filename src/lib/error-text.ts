import { t } from './i18n';
import { errors } from './locales/fr/errors';

/** The English text for an error: what the database or the app refused, or one sentence for anything technical. */
export function errorKey(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? '';
  return message in errors ? message : 'Nothing was saved. Check your connection and try again.';
}

/** The same for what carries its own id: without an answer it may have been saved, and trying again is safe. */
export function resendText(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? '';
  return message in errors ? t(message) : t('No answer. Check your connection and try again: nothing will be counted twice.');
}

/** What to show for an error, never "Failed to fetch" or "JWT expired". */
export const errorText = (error: unknown) => t(errorKey(error));

/** What to tell someone who couldn't sign in: an English text for t(). */
export function loginError(error: unknown): string {
  const { name, message = '', status, code } = (error ?? {}) as { name?: string; message?: string; status?: number; code?: string };
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'Wrong email or password. Check them, then try again.';
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Open the link we sent to your email first, then sign in.';
  }
  if (status === 429) return 'Too many tries. Wait a few minutes, then try again.';
  // Each browser words a lost connection its own way.
  const unreachable = name === 'AuthRetryableFetchError' || (status ?? 0) >= 500 || /fetch|network|load failed/i.test(message);
  if (unreachable) return "Couldn't reach the CRM's database. Check your connection, or try the demo below.";
  return "Couldn't sign you in. Try again.";
}

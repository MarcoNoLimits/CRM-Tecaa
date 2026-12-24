import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/use-auth';
import { useMembership } from '../../hooks/use-membership';
import { useOrg } from '../../hooks/use-shop';
import { setCurrency } from '../../lib/format';
import { t } from '../../lib/i18n';
import { PlainPage } from '../layout/PlainPage';
import { useSignOut } from '../layout/use-sign-out';
import { Button, Message } from '../ui';

export function AuthGuard() {
  const { user, isLoading } = useAuth();
  const membership = useMembership(user?.id);
  const shop = useOrg(membership.data === true);

  if (!isLoading && !user) return <Navigate to="/login" replace />;

  if (membership.data === false) {
    return (
      <PlainPage
        title={t('No access to this CRM')}
        text={t("{account} isn't on the access list. Ask the owner to add you, or sign in with another account.", {
          account: user?.email ?? t('This account'),
        })}
      >
        <SignOutButton />
      </PlainPage>
    );
  }

  // Once the shop is known the app stays open, even if a later refresh fails: nothing being typed is lost.
  if (membership.data && shop.data) {
    setCurrency(shop.data.currency);
    return <Outlet key={shop.data.currency} />;
  }

  const waiting = membership.data ? shop : membership;
  // Without a connection a request is put on hold rather than refused. After a first failure
  // it is tried again on its own, but that is too long to leave someone in front of "Loading…".
  if (waiting.isError || waiting.isPaused || waiting.failureCount > 0) {
    return (
      <PlainPage title={t("The CRM can't reach its database")} text={t('Your data is safe. Try again in a moment.')}>
        <div className="flex flex-col gap-3">
          <Button isLoading={waiting.isFetching} onClick={() => waiting.refetch()}>
            {t('Try again')}
          </Button>
          <SignOutButton />
        </div>
      </PlainPage>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-bg-primary">
      <div aria-hidden className="h-1 shrink-0 bg-flow" />
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4">
        <img src="/tecaa.svg" alt="" className="h-auto w-[148px]" />
        <p className="text-text-tertiary">{t('Loading…')}</p>
      </div>
    </div>
  );
}

function SignOutButton() {
  const { signOut, isBusy, failed } = useSignOut();
  return (
    <>
      <Button variant="secondary" isLoading={isBusy} onClick={signOut}>
        {t('Sign out')}
      </Button>
      {failed && <Message tone="error">{t("You're still signed in. Check your connection, then try again.")}</Message>}
    </>
  );
}

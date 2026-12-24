import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/use-auth';
import { useMembership } from '../../hooks/use-membership';
import { useOrg } from '../../hooks/use-shop';
import { setCurrency } from '../../lib/format';
import { Button } from '../ui';
import { t } from '../../lib/i18n';

function Message({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex h-screen items-center justify-center bg-bg-primary p-6">
      <div className="max-w-sm text-center space-y-4">
        <h1 className="text-xl font-[590] text-text-primary">{title}</h1>
        <p className="text-sm text-text-tertiary">{text}</p>
        <div className="flex justify-center gap-3">{children}</div>
      </div>
    </div>
  );
}

export function AuthGuard() {
  const { user, isLoading, signOut } = useAuth();
  const membership = useMembership(user?.id);
  const shop = useOrg(membership.data === true);
  if (shop.data) setCurrency(shop.data.currency);

  if (!isLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (isLoading || membership.isLoading || (membership.data && shop.isLoading)) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg-primary">
        <div className="animate-pulse text-text-tertiary">{t('Loading...')}</div>
      </div>
    );
  }

  if (membership.isError || shop.isError) {
    return (
      <Message title={t('The CRM can\'t reach its database')} text={t('Your data is safe. Try again in a moment.')}>
        <Button size="sm" onClick={() => (membership.isError ? membership.refetch() : shop.refetch())}>{t('Try again')}</Button>
        <Button size="sm" variant="ghost" onClick={() => signOut()}>{t('Sign out')}</Button>
      </Message>
    );
  }

  if (!membership.data) {
    return (
      <Message
        title={t('No access to this CRM')}
        text={t("{account} isn't on the access list. Ask the owner to add you, or sign in with another account.", {
          account: user?.email ?? t('This account'),
        })}
      >
        <Button size="sm" variant="secondary" onClick={() => signOut()}>{t('Sign out')}</Button>
      </Message>
    );
  }

  return <Outlet key={shop.data?.currency} />;
}

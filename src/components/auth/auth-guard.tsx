import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/use-auth';
import { useMembership } from '../../hooks/use-membership';
import { Button } from '../ui';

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

  if (!isLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (isLoading || membership.isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg-primary">
        <div className="animate-pulse text-text-tertiary">Loading...</div>
      </div>
    );
  }

  if (membership.isError) {
    return (
      <Message title="The CRM can't reach its database" text="Your data is safe. Try again in a moment.">
        <Button size="sm" onClick={() => membership.refetch()}>Try again</Button>
        <Button size="sm" variant="ghost" onClick={() => signOut()}>Sign out</Button>
      </Message>
    );
  }

  if (!membership.data) {
    return (
      <Message
        title="No access to this CRM"
        text={`${user?.email ?? 'This account'} isn't on the access list. Ask the owner to add you, or sign in with another account.`}
      >
        <Button size="sm" variant="secondary" onClick={() => signOut()}>Sign out</Button>
      </Message>
    );
  }

  return <Outlet />;
}

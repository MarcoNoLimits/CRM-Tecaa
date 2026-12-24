import { useState } from 'react';
import { useAuth } from '../../hooks/use-auth';

/** Signing out needs the connection, so it can fail. */
export function useSignOut() {
  const { signOut } = useAuth();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  return {
    signOut: () => {
      setState('busy');
      signOut().then(
        () => setState('idle'),
        () => setState('failed'),
      );
    },
    isBusy: state === 'busy',
    failed: state === 'failed',
  };
}

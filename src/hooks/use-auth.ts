import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useSaleStore } from '../components/till/sale-store';
import { forgetDraft } from '../lib/restock';
import { useAuthStore } from '../stores/auth-store';

export function useAuth() {
  const { user, session, isLoading, setSession, setLoading } = useAuthStore();

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // The next person on this computer must not find the customer or the supplier of the last one.
      if (event === 'SIGNED_OUT') {
        useSaleStore.getState().reset();
        forgetDraft();
      }
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [setSession, setLoading]);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    // Only here: the shop's other phones and tills stay signed in.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  };

  return { user, session, isLoading, signIn, signInWithGoogle, signOut };
}

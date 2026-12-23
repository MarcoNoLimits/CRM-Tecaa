import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemo } from '../lib/demo/mode';
import type { Profile } from '../types/schema';

/** Whether the signed-in account is on the CRM's own access list. */
export function useMembership(userId: string | undefined) {
  return useQuery({
    queryKey: ['membership', userId],
    queryFn: async () => {
      if (isDemo) return true;
      const { data, error } = await supabase.from('members').select('user_id').eq('user_id', userId!);
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    enabled: Boolean(userId),
  });
}

export function useTeam() {
  return useQuery({
    queryKey: ['profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as unknown as Profile[];
    },
  });
}

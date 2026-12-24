import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { ActivityWithRelations, ActivityInsert, ActivityUpdate } from '../types/schema';
import { patchCached } from './optimistic';

interface ActivityFilters {
  type?: string;
  contact_id?: string;
  company_id?: string;
  deal_id?: string;
}

export function useActivities(filters?: ActivityFilters) {
  return useQuery({
    queryKey: ['activities', filters],
    queryFn: async () => {
      let query = supabase
        .from('activities')
        .select('*, contacts(id, first_name, last_name), companies(id, name), deals(id, title)')
        .order('created_at', { ascending: false });
      if (filters?.type) query = query.eq('type', filters.type);
      if (filters?.contact_id) query = query.eq('contact_id', filters.contact_id);
      if (filters?.company_id) query = query.eq('company_id', filters.company_id);
      if (filters?.deal_id) query = query.eq('deal_id', filters.deal_id);
      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as ActivityWithRelations[];
    },
  });
}

export function useCreateActivity() {
  return useMutation({
    mutationFn: async (payload: ActivityInsert) => {
      const { error } = await supabase.from('activities').insert(payload);
      if (error) throw error;
    },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...changes }: ActivityUpdate & { id: string }) => {
      const { error } = await supabase
        .from('activities')
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, ...changes }) => patchCached(queryClient, 'activities', id, { ...changes, updated_at: new Date().toISOString() }),
    onError: (_error, _changes, undo) => undo?.(),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('activities').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: (id) => patchCached(queryClient, 'activities', id, null),
    onError: (_error, _id, undo) => undo?.(),
  });
}

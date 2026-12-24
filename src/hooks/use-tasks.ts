import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { TaskWithAssignee, TaskInsert, TaskUpdate } from '../types/schema';
import { patchCached } from './optimistic';

interface TaskFilters {
  status?: string;
  assignee_id?: string;
  contact_id?: string;
  deal_id?: string;
}

export function useTasks(filters?: TaskFilters) {
  return useQuery({
    queryKey: ['tasks', filters],
    queryFn: async () => {
      let query = supabase
        .from('tasks')
        .select('*, profiles!assignee_id(id, full_name), contacts(id, first_name, last_name), companies(id, name)')
        .order('created_at', { ascending: false });
      if (filters?.status) query = query.eq('status', filters.status);
      if (filters?.assignee_id) query = query.eq('assignee_id', filters.assignee_id);
      if (filters?.contact_id) query = query.eq('contact_id', filters.contact_id);
      if (filters?.deal_id) query = query.eq('deal_id', filters.deal_id);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as TaskWithAssignee[];
    },
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: ['tasks', 'detail', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, profiles!assignee_id(id, full_name), contacts(id, first_name, last_name), companies(id, name)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as TaskWithAssignee;
    },
    enabled: Boolean(id),
  });
}

export function useCreateTask() {
  return useMutation({
    mutationFn: async (payload: TaskInsert) => {
      const { error } = await supabase.from('tasks').insert(payload);
      if (error) throw error;
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...changes }: TaskUpdate & { id: string }) => {
      const { error } = await supabase
        .from('tasks')
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, ...changes }) => patchCached(queryClient, 'tasks', id, { ...changes, updated_at: new Date().toISOString() }),
    onError: (_error, _changes, undo) => undo?.(),
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: (id) => patchCached(queryClient, 'tasks', id, null),
    onError: (_error, _id, undo) => undo?.(),
  });
}

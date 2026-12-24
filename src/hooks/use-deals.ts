import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { inStage, stageAfterQuote } from '../lib/leads';
import type { DealWithRelations, DealInsert, DealUpdate } from '../types/schema';
import { fetchAll } from './fetch-all';
import { patchCached } from './optimistic';
import { usePipelineStages } from './use-pipeline-stages';

const COLUMNS =
  '*, contacts(id, first_name, last_name), companies(id, name), pipeline_stages(id, name, color, position, probability, outcome)';

export function useDeals() {
  return useQuery({
    queryKey: ['deals'],
    queryFn: () =>
      fetchAll<DealWithRelations>((from, to) =>
        supabase
          .from('deals')
          .select(COLUMNS)
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to),
      ),
  });
}

export function useDeal(id: string) {
  return useQuery({
    queryKey: ['deals', 'detail', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('deals').select(COLUMNS).eq('id', id).single();
      if (error) throw error;
      return data as unknown as DealWithRelations;
    },
    enabled: Boolean(id),
  });
}

export function useCreateDeal() {
  return useMutation({
    mutationFn: async (payload: DealInsert) => {
      const { error } = await supabase.from('deals').insert(payload);
      if (error) throw error;
    },
  });
}

/** Moving a lead is an update too: `mutate({ id, ...inStage(stage) })`. */
export function useUpdateDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...changes }: DealUpdate & { id: string }) => {
      const { error } = await supabase
        .from('deals')
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, ...changes }) => patchCached(queryClient, 'deals', id, { ...changes, updated_at: new Date().toISOString() }),
    onError: (_error, _changes, undo) => undo?.(),
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('deals').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: (id) => patchCached(queryClient, 'deals', id, null),
    onError: (_error, _id, undo) => undo?.(),
  });
}

/** Call it with the lead once its quote is saved: it moves on, unless it was already further. */
export function useLeadQuoted() {
  const { data: stages } = usePipelineStages();
  const update = useUpdateDeal();
  return (lead: DealWithRelations) => {
    const stage = stages && stageAfterQuote(lead, stages);
    if (stage) update.mutate({ id: lead.id, ...inStage(stage) });
  };
}

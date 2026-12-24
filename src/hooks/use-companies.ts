import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { companyMatches } from '../lib/customers';
import { fetchAll } from './fetch-all';
import type { Company, CompanyInsert, CompanyUpdate } from '../types/schema';

/** Every company by name, or those matching a name, website or phone number. */
export function useCompanies(search?: string) {
  return useQuery({
    queryKey: ['companies', undefined],
    queryFn: () =>
      fetchAll<Company>((from, to) =>
        supabase
          .from('companies')
          .select('*')
          .order('name', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
      ),
    select: search ? (companies) => companies.filter((company) => companyMatches(company, search)) : undefined,
  });
}

export function useCompany(id: string) {
  return useQuery({
    queryKey: ['companies', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as Company;
    },
    enabled: Boolean(id),
  });
}

export function useCreateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CompanyInsert) => {
      const { data, error } = await supabase
        .from('companies')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as Company;
    },
    onMutate: async (newData) => {
      await queryClient.cancelQueries({ queryKey: ['companies'] });
      const previousList = queryClient.getQueryData<Company[]>(['companies', undefined]);
      queryClient.setQueryData<Company[]>(['companies', undefined], (old) => [
        ...(old ?? []),
        {
          id: `temp-${Date.now()}`,
          name: newData.name,
          domain: newData.domain ?? null,
          industry: newData.industry ?? null,
          size: newData.size ?? null,
          website: newData.website ?? null,
          owner_id: newData.owner_id ?? null,
          phone: newData.phone ?? null,
          payment_days: newData.payment_days ?? null,
          credit_limit: newData.credit_limit ?? null,
          usual_discount: newData.usual_discount ?? 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);
      return { previousList };
    },
    onError: (_err, _data, context) => {
      if (context?.previousList)
        queryClient.setQueryData(['companies', undefined], context.previousList);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: CompanyUpdate & { id: string }) => {
      const { data, error } = await supabase
        .from('companies')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as Company;
    },
    onMutate: async ({ id, ...updates }) => {
      await queryClient.cancelQueries({ queryKey: ['companies'] });
      const previousList = queryClient.getQueryData<Company[]>(['companies', undefined]);
      const previousItem = queryClient.getQueryData<Company>(['companies', id]);
      queryClient.setQueryData<Company[]>(['companies', undefined], (old) =>
        (old ?? []).map((c) => (c.id === id ? { ...c, ...updates } : c)),
      );
      queryClient.setQueryData<Company>(['companies', id], (old) =>
        old ? { ...old, ...updates } : old,
      );
      return { previousList, previousItem };
    },
    onError: (_err, { id }, context) => {
      if (context?.previousList)
        queryClient.setQueryData(['companies', undefined], context.previousList);
      if (context?.previousItem)
        queryClient.setQueryData(['companies', id], context.previousItem);
    },
    onSettled: (_data, _err, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies', id] });
    },
  });
}

/** `onDeleted` runs at once, before other queries refresh, so the page can leave a company that no longer exists. */
export function useDeleteCompany(onDeleted?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('companies').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['companies'] });
      const previousList = queryClient.getQueryData<Company[]>(['companies', undefined]);
      queryClient.setQueryData<Company[]>(['companies', undefined], (old) =>
        (old ?? []).filter((c) => c.id !== id),
      );
      return { previousList };
    },
    onSuccess: onDeleted,
    onError: (_err, _id, context) => {
      if (context?.previousList)
        queryClient.setQueryData(['companies', undefined], context.previousList);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  });
}

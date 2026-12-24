import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Contact, DealWithRelations, TaskWithAssignee } from '../types/schema';

/** A person or a company: the column that links other records to them, and their id. */
export interface CustomerLink {
  column: 'contact_id' | 'company_id';
  id: string;
}

export function useCustomerLeads({ column, id }: CustomerLink) {
  return useQuery({
    queryKey: ['deals', column, id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('deals')
        .select('*, contacts(id, first_name, last_name), companies(id, name), pipeline_stages(id, name, color, position, outcome)')
        .eq(column, id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as DealWithRelations[];
    },
  });
}

export function useCustomerTasks({ column, id }: CustomerLink) {
  return useQuery({
    queryKey: ['tasks', column, id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, profiles!assignee_id(id, full_name)')
        .eq(column, id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as TaskWithAssignee[];
    },
  });
}

/** The people of a company, by name. */
export function useCompanyPeople(companyId: string) {
  return useQuery({
    queryKey: ['contacts', 'company', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contacts')
        .select('*')
        .eq('company_id', companyId)
        .order('first_name', { ascending: true });
      if (error) throw error;
      return data as unknown as Contact[];
    },
  });
}

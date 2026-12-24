import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { ShopDocument } from '../../types/schema';

type Numbered = Pick<ShopDocument, 'id' | 'type' | 'year' | 'number'>;

/** The numbers of these documents, by id: a credit note only knows the id of its invoice. */
export function useDocumentNumbers(ids: string[]) {
  return useQuery({
    queryKey: ['documents', 'numbers', ids],
    queryFn: async () => {
      const { data, error } = await supabase.from('documents').select('id, type, year, number').in('id', ids);
      if (error) throw error;
      return new Map((data as unknown as Numbered[]).map((doc) => [doc.id, doc]));
    },
    enabled: ids.length > 0,
    placeholderData: (previous) => previous,
  });
}

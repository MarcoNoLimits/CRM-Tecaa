import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type {
  DocumentType,
  DocumentWithDetails,
  Org,
  PaymentMethod,
  Product,
  ProductInput,
  ShopSummary,
  StockMovement,
} from '../types/schema';

// Every mutation refreshes all queries (see main.tsx), so stock, debts and totals
// on other screens follow an invoice without extra work here.

const DOCUMENT_COLUMNS = '*, contacts(id, phone, email), document_items(*), payments(*)';
const PAGE = 1000;

export function useOrg(enabled = true) {
  return useQuery({
    queryKey: ['org'],
    queryFn: async () => {
      const { data, error } = await supabase.from('orgs').select('*').single();
      if (error) throw error;
      return data as unknown as Org;
    },
    enabled,
  });
}

export function useUpdateOrg() {
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<Org> & { id: string }) => {
      const { error } = await supabase.from('orgs').update(values).eq('id', id);
      if (error) throw error;
    },
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      // Supabase returns at most 1000 rows at a time.
      const all: Product[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .order('name', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        all.push(...(data as unknown as Product[]));
        if (data.length < PAGE) return all;
      }
    },
  });
}

export function useSaveProduct() {
  return useMutation({
    mutationFn: async ({ id, stock, ...values }: ProductInput & { id?: string; stock?: number }) => {
      if (id) {
        const { error } = await supabase
          .from('products')
          .update({ ...values, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase.from('products').insert(values).select('id').single();
      if (error) throw error;
      if (stock) await callShop('adjust_stock', { p_product: data.id, p_change: stock, p_reason: 'restock' });
    },
  });
}

export function useDeleteProduct() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
    },
  });
}

export function useStockMovements(productId: string | null) {
  return useQuery({
    queryKey: ['stock_movements', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stock_movements')
        .select('*')
        .eq('product_id', productId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as unknown as StockMovement[];
    },
    enabled: Boolean(productId),
  });
}

interface DocumentFilters {
  type?: DocumentType;
  unpaid?: boolean;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  limit?: number;
}

export function useDocuments({ type, unpaid, contactId, companyId, dealId, limit = 100 }: DocumentFilters) {
  return useQuery({
    queryKey: ['documents', { type, unpaid, contactId, companyId, dealId, limit }],
    queryFn: async () => {
      let query = supabase
        .from('documents')
        .select(DOCUMENT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (type) query = query.eq('type', type);
      if (unpaid) query = query.gt('owed', 0);
      if (contactId) query = query.eq('contact_id', contactId);
      if (companyId) query = query.eq('company_id', companyId);
      if (dealId) query = query.eq('deal_id', dealId);
      const { data, error } = await query;
      if (error) throw error;
      return (data as unknown as DocumentWithDetails[]).map(sortItems);
    },
    placeholderData: (previous) => previous,
  });
}

const sortItems = (doc: DocumentWithDetails): DocumentWithDetails => ({
  ...doc,
  document_items: [...doc.document_items].sort((a, b) => a.position - b.position),
});

async function fetchDocument(id: string): Promise<DocumentWithDetails> {
  const { data, error } = await supabase.from('documents').select(DOCUMENT_COLUMNS).eq('id', id).single();
  if (error) throw error;
  return sortItems(data as unknown as DocumentWithDetails);
}

export function useDocument(id: string | null | undefined) {
  return useQuery({ queryKey: ['documents', id], queryFn: () => fetchDocument(id!), enabled: Boolean(id) });
}

export function useShopSummary(days: number) {
  return useQuery({
    queryKey: ['shop_summary', days],
    queryFn: async () =>
      (await callShop('shop_summary', {
        p_days: days,
        p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })) as ShopSummary,
  });
}

export interface NewDocument {
  p_type: Exclude<DocumentType, 'credit_note'>;
  p_items: Array<{ product_id: string | null; name: string; quantity: number; unit_price: number }>;
  p_contact?: string | null;
  p_company?: string | null;
  p_discount?: number;
  p_paid?: number;
  p_method?: PaymentMethod | null;
  p_due_date?: string | null;
  p_notes?: string | null;
  p_source?: string | null;
  p_deal?: string | null;
}

async function callShop(name: string, args: object): Promise<unknown> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const useCreateDocument = () =>
  useMutation({
    mutationFn: async (doc: NewDocument) => fetchDocument((await callShop('create_document', doc)) as string),
  });

export const useAddPayment = () =>
  useMutation({
    mutationFn: (args: { p_document: string; p_method: PaymentMethod; p_amount: number }) => callShop('add_payment', args),
  });

export const useChangePaymentMethod = () =>
  useMutation({
    mutationFn: (args: { p_payment: string; p_method: PaymentMethod }) => callShop('change_payment_method', args),
  });

/** Issues a credit note for the whole invoice and returns the credit note's id. */
export const useCancelInvoice = () =>
  useMutation({
    mutationFn: (args: { p_document: string; p_reason: string }) => callShop('cancel_invoice', args) as Promise<string>,
  });

export const useAdjustStock = () =>
  useMutation({
    mutationFn: (args: { p_product: string; p_change: number; p_reason: 'restock' | 'correction' }) =>
      callShop('adjust_stock', args),
  });

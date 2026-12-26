import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { fetchAll } from './fetch-all';
import type {
  CashDay,
  DayClosing,
  Debts,
  DeliveryWithItems,
  DiscountUnit,
  DocumentType,
  DocumentWithDetails,
  LeftOn,
  Org,
  PaymentMethod,
  Product,
  ProductInput,
  Serial,
  ShopDocument,
  ShopReport,
  ShopSummary,
  StockMovementWithLinks,
  Supplier,
} from '../types/schema';

// Every mutation refreshes all queries (see main.tsx), so stock, debts and totals
// on other screens follow an invoice without extra work here.

const DOCUMENT_COLUMNS =
  '*, contacts(id, phone, email), companies(id, phone), document_items(*), payments(*), reminders(*)';
/** Everything but the photo, which is only loaded with one product. */
const PRODUCT_COLUMNS =
  'id, name, reference, category, barcode, price, cost, stock, low_stock, brand, unit, description, supplier_id, has_serials, created_at, updated_at';
const PAGE = 1000;

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

async function callShop<T = unknown>(name: string, args: object): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

// ── The shop ────────────────────────────────────────────────────────────────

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

// ── Products ────────────────────────────────────────────────────────────────

/** Every product, by name. `photo` is always null here: useProduct() has it. */
export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      // Supabase returns at most 1000 rows at a time.
      const all: Product[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('products')
          .select(PRODUCT_COLUMNS)
          .order('name', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        all.push(...(data as unknown as Product[]).map((product) => ({ ...product, photo: null })));
        if (data.length < PAGE) return all;
      }
    },
  });
}

export function useProduct(id: string | null | undefined) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select('*').eq('id', id!).single();
      if (error) throw error;
      return data as unknown as Product;
    },
    enabled: Boolean(id),
  });
}

/**
 * Creates or changes a product and returns its id. A new product gets `newId`, made when the form opens:
 * when the first answer was lost, trying again finds the product instead of adding it twice.
 */
export function useSaveProduct() {
  return useMutation({
    mutationFn: async ({ id, newId, ...values }: ProductInput & { id?: string; newId?: string }): Promise<string> => {
      const update = (product: string) =>
        supabase
          .from('products')
          .update({ ...values, updated_at: new Date().toISOString() })
          .eq('id', product)
          .select('id');
      if (id) {
        const { error } = await update(id);
        if (error) throw error;
        return id;
      }
      const { data, error } = await supabase.from('products').insert({ ...values, id: newId }).select('id').single();
      if (!error) return data.id as string;
      if (error.code !== '23505' || !newId) throw error;
      const again = await update(newId);
      if (again.error || again.data.length === 0) throw error;
      return newId;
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

/** Serial numbers of a product still in the shop. */
export function useSerials(productId: string | null | undefined) {
  return useQuery({
    queryKey: ['serials', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('serials')
        .select('*')
        .eq('product_id', productId!)
        .is('document_id', null)
        .order('serial', { ascending: true });
      if (error) throw error;
      return data as unknown as Serial[];
    },
    enabled: Boolean(productId),
  });
}

const IDS = 100;

/** The numbers of the pieces in the shop, by product. The first ones to arrive come first. */
export function useSerialsInStock(productIds: string[]) {
  const ids = [...productIds].sort();
  return useQuery({
    queryKey: ['serials', 'in stock', ids],
    queryFn: async () => {
      const found = new Map<string, string[]>();
      // The ids travel in the address of the request, which cannot be endless.
      for (let start = 0; start < ids.length; start += IDS) {
        const rows = await fetchAll<Pick<Serial, 'product_id' | 'serial'>>((from, to) =>
          supabase
            .from('serials')
            .select('product_id, serial')
            .in('product_id', ids.slice(start, start + IDS))
            .is('document_id', null)
            .order('created_at', { ascending: true })
            .order('serial', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to),
        );
        for (const { product_id, serial } of rows) found.set(product_id, [...(found.get(product_id) ?? []), serial]);
      }
      return found;
    },
    enabled: ids.length > 0,
    // Adding a second phone must not hide the number of the first one.
    placeholderData: keepPreviousData,
  });
}

/** The products that have a piece with this serial number in stock. Two makers can use the same number. */
export async function findSerial(serial: string): Promise<string[]> {
  const { data, error } = await supabase.from('serials').select('product_id').eq('serial', serial).is('document_id', null);
  if (error) throw error;
  return (data as unknown as Pick<Serial, 'product_id'>[]).map(({ product_id }) => product_id);
}

export interface ImportRow {
  /** Set when the shop already has this product: only its prices change. */
  product_id?: string | null;
  name: string;
  reference?: string | null;
  barcode?: string | null;
  category?: string | null;
  cost?: number | null;
  price: number;
  quantity?: number | null;
}

/** Saves all rows or none. The id undoes the import. Made in the browser, it also makes sure a retry adds nothing twice. */
export const useImportProducts = () =>
  useMutation({
    mutationFn: (args: { p_id: string; p_rows: ImportRow[]; p_update_prices: boolean }) =>
      callShop<{ id: string; added: number; updated: number }>('import_products', args),
  });

export const useUndoImport = () =>
  useMutation({ mutationFn: (importId: string) => callShop('undo_import', { p_import: importId }) });

// ── Stock ───────────────────────────────────────────────────────────────────

export function useStockMovements(productId: string | null | undefined, limit = 20) {
  return useQuery({
    queryKey: ['stock_movements', productId, limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stock_movements')
        .select('*, documents(id, type, year, number, customer_name), deliveries(id, year, number, supplier_name)')
        .eq('product_id', productId!)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as unknown as StockMovementWithLinks[];
    },
    enabled: Boolean(productId),
  });
}

/** `removal` takes a negative p_change and refuses to go below zero. */
export const useAdjustStock = () =>
  useMutation({
    mutationFn: (args: {
      /** One for each change, so a retry never moves the stock twice. */
      p_id: string;
      p_product: string;
      p_change: number;
      p_reason: 'restock' | 'removal' | 'correction';
      p_note?: string | null;
      /** The pieces taken out, for a product with serial numbers. */
      p_serials?: string[];
    }) => callShop('adjust_stock', args),
  });

/** "This is what I counted." */
export const useCountStock = () =>
  useMutation({
    mutationFn: (args: { p_product: string; p_counted: number; p_note?: string | null }) => callShop('count_stock', args),
  });

export function useSuppliers() {
  return useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').order('name', { ascending: true });
      if (error) throw error;
      return data as unknown as Supplier[];
    },
  });
}

export function useSaveSupplier() {
  return useMutation({
    mutationFn: async ({ id, ...values }: { id?: string; name: string; phone?: string | null }): Promise<Supplier> => {
      const query = id ? supabase.from('suppliers').update(values).eq('id', id) : supabase.from('suppliers').insert(values);
      const { data, error } = await query.select('*').single();
      if (error) throw error.code === '23505' ? new Error('This supplier already exists') : error;
      return data as unknown as Supplier;
    },
  });
}

export function useDeliveries(limit = 20) {
  return useQuery({
    queryKey: ['deliveries', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, delivery_items(*)')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as unknown as DeliveryWithItems[];
    },
  });
}

/** One delivery by its id, null when there is none. For a link to one that is older than the list. */
export function useDelivery(id: string | null) {
  return useQuery({
    queryKey: ['deliveries', 'one', id],
    enabled: id !== null,
    queryFn: async () => {
      const { data, error } = await supabase.from('deliveries').select('*, delivery_items(*)').eq('id', id as string);
      if (error) throw error;
      return (data as unknown as DeliveryWithItems[])[0] ?? null;
    },
  });
}

export interface NewDelivery {
  /** Made in the browser with crypto.randomUUID() when the form opens, so a retry never adds the stock twice. */
  p_id: string;
  p_items: Array<{ product_id: string; quantity: number; unit_cost: number; unit_price: number; serials?: string[] }>;
  p_supplier?: string | null;
  p_supplier_invoice?: string | null;
  p_paid: boolean;
}

/** Adds the stock and updates buying and selling prices together. Returns the delivery's id. */
export const useReceiveDelivery = () =>
  useMutation({ mutationFn: (delivery: NewDelivery) => callShop<string>('receive_delivery', delivery) });

export const usePayDelivery = () =>
  useMutation({ mutationFn: (deliveryId: string) => callShop('pay_delivery', { p_delivery: deliveryId }) });

// ── Documents ───────────────────────────────────────────────────────────────

interface DocumentFilters {
  type?: DocumentType;
  types?: DocumentType[];
  status?: ShopDocument['status'];
  unpaid?: boolean;
  paid?: boolean;
  contactId?: string;
  companyId?: string;
  dealId?: string;
  /** Part of a customer's name, or a document's number. */
  search?: string;
  limit?: number;
}

export function useDocuments({ limit = 100, ...filters }: DocumentFilters) {
  return useQuery({
    queryKey: ['documents', { ...filters, limit }],
    queryFn: async () => {
      let query = supabase
        .from('documents')
        .select(DOCUMENT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (filters.type) query = query.eq('type', filters.type);
      if (filters.types) query = query.in('type', filters.types);
      if (filters.status) query = query.eq('status', filters.status);
      if (filters.unpaid) query = query.gt('owed', 0);
      if (filters.paid) query = query.eq('type', 'invoice').eq('status', 'issued').eq('owed', 0);
      if (filters.contactId) query = query.eq('contact_id', filters.contactId);
      if (filters.companyId) query = query.eq('company_id', filters.companyId);
      if (filters.dealId) query = query.eq('deal_id', filters.dealId);
      const search = filters.search?.replace(/[%,()"\\]/g, ' ').trim();
      if (search) {
        const number = Number(/(\d{1,9})$/.exec(search)?.[1]);
        query = query.or(`customer_name.ilike.%${search}%${number ? `,number.eq.${number}` : ''}`);
      }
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

/** The documents this one was made from, and those made from it or charged by it. */
export function useLinkedDocuments(doc: Pick<ShopDocument, 'id' | 'source_id' | 'invoice_id'> | null | undefined) {
  return useQuery({
    queryKey: ['documents', 'linked', doc?.id, doc?.source_id, doc?.invoice_id],
    queryFn: async () => {
      const before = [doc!.source_id, doc!.invoice_id].filter(Boolean).map((id) => `id.eq.${id}`);
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .or([...before, `source_id.eq.${doc!.id}`, `invoice_id.eq.${doc!.id}`].join(','))
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as unknown as ShopDocument[];
    },
    enabled: Boolean(doc),
  });
}

export interface NewDocumentItem {
  product_id: string | null;
  name: string;
  quantity: number;
  /** The price used on this document; the product's own price is kept beside it. */
  unit_price: number;
  discount?: number;
  discount_unit?: DiscountUnit;
  serials?: string[];
}

export interface NewDocument {
  /** Made in the browser with crypto.randomUUID() when the form opens, so sending the same sale twice records it once. */
  p_id: string;
  p_type: Exclude<DocumentType, 'credit_note'>;
  p_items: NewDocumentItem[];
  p_contact?: string | null;
  p_company?: string | null;
  /** On the total, after the discounts on lines. */
  p_discount?: number;
  p_discount_unit?: DiscountUnit;
  p_paid?: number;
  p_method?: PaymentMethod | null;
  /** Left out, an invoice uses the customer's own payment delay. */
  p_due_date?: string | null;
  p_notes?: string | null;
  p_source?: string | null;
  /** Several delivery notes of one customer, charged on one invoice. */
  p_sources?: string[] | null;
  p_deal?: string | null;
  p_deliver_to?: string | null;
  p_vehicle?: string | null;
  p_route?: string | null;
}

/** The document is in the database; only reading it back failed. */
export class SavedError extends Error {
  constructor(readonly documentId: string) {
    super('It was saved, but it cannot be shown right now');
  }
}

/** Tells a screen opened since then that a sale is still on its way. */
export const CREATE_DOCUMENT = ['create_document'];

/** The one door for every sale and document. */
export const useCreateDocument = () =>
  useMutation({
    mutationKey: CREATE_DOCUMENT,
    mutationFn: async (doc: NewDocument) => {
      const id = await callShop<string>('create_document', doc);
      try {
        return await fetchDocument(id).catch(() => fetchDocument(id));
      } catch {
        throw new SavedError(id);
      }
    },
  });

/** What is still to invoice or to deliver on these documents. Nothing is asked when there are none. */
export function useLeftOn(documents: string[], type: 'invoice' | 'delivery_note' | 'transport_note') {
  return useQuery({
    queryKey: ['documents', 'left', type, documents],
    queryFn: () => callShop<LeftOn[]>('left_on', { p_documents: documents, p_type: type }),
    enabled: documents.length > 0,
  });
}

export const useAddPayment = () =>
  useMutation({
    mutationFn: (args: { p_id: string; p_document: string; p_method: PaymentMethod; p_amount: number }) => callShop('add_payment', args),
  });

export const useChangePaymentMethod = () =>
  useMutation({
    mutationFn: (args: { p_payment: string; p_method: PaymentMethod }) => callShop('change_payment_method', args),
  });

/** Issues a credit note for the whole invoice and returns the credit note's id. */
export const useCancelInvoice = () =>
  useMutation({
    mutationFn: (args: { p_document: string; p_reason: string }) => callShop<string>('cancel_invoice', args),
  });

/** Remembers that a reminder was sent for these unpaid invoices. */
export const useLogReminder = () =>
  useMutation({ mutationFn: (documentIds: string[]) => callShop('log_reminder', { p_documents: documentIds }) });

// ── Totals ──────────────────────────────────────────────────────────────────

export function useShopSummary(days: number) {
  return useQuery({
    queryKey: ['shop_summary', days],
    queryFn: () => callShop<ShopSummary>('shop_summary', { p_days: days, p_timezone: timezone() }),
  });
}

/** Sales between two days ('2026-12-24'), both included. */
export function useShopReport(from: string, to: string) {
  return useQuery({
    queryKey: ['shop_report', from, to],
    queryFn: () => callShop<ShopReport>('shop_report', { p_from: from, p_to: to, p_timezone: timezone() }),
    placeholderData: (previous) => previous,
  });
}

/** Who owes what, most urgent first. */
export function useDebts(today: string) {
  return useQuery({ queryKey: ['debts', today], queryFn: () => callShop<Debts>('debts', { p_today: today }) });
}

/** The day's cash so far, the last count, and the closing if it was done. */
export function useCashDay(day: string) {
  return useQuery({
    queryKey: ['cash_day', day],
    queryFn: () => callShop<CashDay>('cash_day', { p_day: day, p_timezone: timezone() }),
    // Another phone may have taken cash a minute ago.
    staleTime: 0,
  });
}

export const useCloseDay = () =>
  useMutation({
    mutationFn: (args: { p_day: string; p_opening: number; p_taken_out: number; p_counted: number }) =>
      callShop<DayClosing>('close_day', { ...args, p_timezone: timezone() }),
  });

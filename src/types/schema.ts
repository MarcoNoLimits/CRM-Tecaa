// Supabase Database type — uses 'crm' as the schema with a public key proxy
// so supabase-js v2 can resolve table types correctly
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          role: 'admin' | 'manager' | 'member';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: 'admin' | 'manager' | 'member';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: 'admin' | 'manager' | 'member';
          created_at?: string;
          updated_at?: string;
        };
      };
      companies: {
        Row: {
          id: string;
          name: string;
          domain: string | null;
          industry: string | null;
          size: string | null;
          website: string | null;
          owner_id: string | null;
          phone: string | null;
          payment_days: number | null;
          credit_limit: number | null;
          usual_discount: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          domain?: string | null;
          industry?: string | null;
          size?: string | null;
          website?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          payment_days?: number | null;
          credit_limit?: number | null;
          usual_discount?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          domain?: string | null;
          industry?: string | null;
          size?: string | null;
          website?: string | null;
          owner_id?: string | null;
          phone?: string | null;
          payment_days?: number | null;
          credit_limit?: number | null;
          usual_discount?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      contacts: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          email: string | null;
          phone: string | null;
          company_id: string | null;
          status: 'active' | 'inactive' | 'lead' | 'archived';
          owner_id: string | null;
          payment_days: number | null;
          credit_limit: number | null;
          usual_discount: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          first_name: string;
          last_name: string;
          email?: string | null;
          phone?: string | null;
          company_id?: string | null;
          status?: 'active' | 'inactive' | 'lead' | 'archived';
          owner_id?: string | null;
          payment_days?: number | null;
          credit_limit?: number | null;
          usual_discount?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          first_name?: string;
          last_name?: string;
          email?: string | null;
          phone?: string | null;
          company_id?: string | null;
          status?: 'active' | 'inactive' | 'lead' | 'archived';
          owner_id?: string | null;
          payment_days?: number | null;
          credit_limit?: number | null;
          usual_discount?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      pipeline_stages: {
        Row: {
          id: string;
          name: string;
          color: string | null;
          position: number;
          probability: number;
          outcome: 'open' | 'won' | 'lost';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          color?: string | null;
          position: number;
          probability?: number;
          outcome?: 'open' | 'won' | 'lost';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          color?: string | null;
          position?: number;
          probability?: number;
          outcome?: 'open' | 'won' | 'lost';
          created_at?: string;
          updated_at?: string;
        };
      };
      deals: {
        Row: {
          id: string;
          title: string;
          value: number | null;
          stage_id: string | null;
          contact_id: string | null;
          company_id: string | null;
          owner_id: string | null;
          status: 'open' | 'won' | 'lost';
          close_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          value?: number | null;
          stage_id?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          owner_id?: string | null;
          status?: 'open' | 'won' | 'lost';
          close_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          value?: number | null;
          stage_id?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          owner_id?: string | null;
          status?: 'open' | 'won' | 'lost';
          close_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      activities: {
        Row: {
          id: string;
          type: 'call' | 'email' | 'meeting' | 'note';
          subject: string;
          description: string | null;
          contact_id: string | null;
          company_id: string | null;
          deal_id: string | null;
          owner_id: string | null;
          due_date: string | null;
          completed_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          type: 'call' | 'email' | 'meeting' | 'note';
          subject: string;
          description?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          deal_id?: string | null;
          owner_id?: string | null;
          due_date?: string | null;
          completed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          type?: 'call' | 'email' | 'meeting' | 'note';
          subject?: string;
          description?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          deal_id?: string | null;
          owner_id?: string | null;
          due_date?: string | null;
          completed_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      tasks: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          status: 'todo' | 'in_progress' | 'done' | 'cancelled';
          priority: 'urgent' | 'high' | 'medium' | 'low';
          assignee_id: string | null;
          due_date: string | null;
          contact_id: string | null;
          company_id: string | null;
          deal_id: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          status?: 'todo' | 'in_progress' | 'done' | 'cancelled';
          priority?: 'urgent' | 'high' | 'medium' | 'low';
          assignee_id?: string | null;
          due_date?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          deal_id?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          status?: 'todo' | 'in_progress' | 'done' | 'cancelled';
          priority?: 'urgent' | 'high' | 'medium' | 'low';
          assignee_id?: string | null;
          due_date?: string | null;
          contact_id?: string | null;
          company_id?: string | null;
          deal_id?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
  // Also expose as 'crm' for reference
  crm: {
    Tables: Database['public']['Tables'];
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
};

// Convenience type aliases (using public schema key which supabase-js resolves)
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Company = Database['public']['Tables']['companies']['Row'];
export type Contact = Database['public']['Tables']['contacts']['Row'];
export type PipelineStage = Database['public']['Tables']['pipeline_stages']['Row'];
export type Deal = Database['public']['Tables']['deals']['Row'];
export type Activity = Database['public']['Tables']['activities']['Row'];
export type Task = Database['public']['Tables']['tasks']['Row'];

// Insert type helpers
export type CompanyInsert = Database['public']['Tables']['companies']['Insert'];
export type CompanyUpdate = Database['public']['Tables']['companies']['Update'];
export type ContactInsert = Database['public']['Tables']['contacts']['Insert'];
export type ContactUpdate = Database['public']['Tables']['contacts']['Update'];
export type PipelineStageInsert = Database['public']['Tables']['pipeline_stages']['Insert'];
export type PipelineStageUpdate = Database['public']['Tables']['pipeline_stages']['Update'];
export type DealInsert = Database['public']['Tables']['deals']['Insert'];
export type DealUpdate = Database['public']['Tables']['deals']['Update'];
export type ActivityInsert = Database['public']['Tables']['activities']['Insert'];
export type ActivityUpdate = Database['public']['Tables']['activities']['Update'];
export type TaskInsert = Database['public']['Tables']['tasks']['Insert'];
export type TaskUpdate = Database['public']['Tables']['tasks']['Update'];

// Enriched types with joined relations
export type ContactWithCompany = Contact & {
  companies: Pick<Company, 'id' | 'name'> | null;
};

export type DealWithRelations = Deal & {
  contacts: Pick<Contact, 'id' | 'first_name' | 'last_name'> | null;
  companies: Pick<Company, 'id' | 'name'> | null;
  pipeline_stages: Pick<PipelineStage, 'id' | 'name' | 'color' | 'position' | 'probability' | 'outcome'> | null;
};

export type ActivityWithRelations = Activity & {
  contacts: Pick<Contact, 'id' | 'first_name' | 'last_name'> | null;
  companies: Pick<Company, 'id' | 'name'> | null;
  deals: Pick<Deal, 'id' | 'title'> | null;
};

export type TaskWithAssignee = Task & {
  profiles: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
  contacts: Pick<Contact, 'id' | 'first_name' | 'last_name'> | null;
  companies: Pick<Company, 'id' | 'name'> | null;
};

// ─── Shop (supabase/migrations/0005_shop.sql and 0006_design_crm.sql) ─────────

export const PAYMENT_METHODS = ['cash', 'orange_money', 'moov_money', 'wave', 'card', 'transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type DiscountUnit = 'percent' | 'amount';

export interface Org {
  id: string;
  name: string;
  currency: string;
  phone: string | null;
  address: string | null;
  tax_id: string | null;
  tax_rate: number;
  receipt_note: string | null;
}

export interface Product {
  id: string;
  name: string;
  /** Unique in the shop. Left empty, the database makes one: RIZ-001. */
  reference: string;
  category: string | null;
  barcode: string | null;
  price: number;
  cost: number;
  stock: number;
  low_stock: number;
  brand: string | null;
  unit: string | null;
  description: string | null;
  /** A small picture as a data URL. Only loaded on the product's own page. */
  photo: string | null;
  supplier_id: string | null;
  /** Each piece has its own serial number (phones, computers). */
  has_serials: boolean;
  created_at: string;
  updated_at: string;
}
export type ProductInput = Pick<Product, 'name' | 'price' | 'cost' | 'low_stock'> &
  Partial<
    Pick<Product, 'category' | 'barcode' | 'reference' | 'brand' | 'unit' | 'description' | 'photo' | 'supplier_id' | 'has_serials'>
  >;

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  created_at: string;
}

export interface Serial {
  id: string;
  product_id: string;
  serial: string;
  /** The invoice it was sold on; null while it is in the shop. */
  document_id: string | null;
  created_at: string;
}

export const DOCUMENT_TYPES = [
  'quote',
  'proforma',
  'order',
  'invoice',
  'delivery_note',
  'transport_note',
  'credit_note',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export interface DocumentItem {
  id: string;
  document_id: string;
  position: number;
  product_id: string | null;
  name: string;
  /** The product's reference and normal price as they were that day. */
  reference: string | null;
  list_price: number;
  quantity: number;
  /** The price used on this document. */
  unit_price: number;
  /** The discount as typed (5 with 'percent'), then the money it takes off the line. */
  discount_value: number;
  discount_unit: DiscountUnit;
  discount: number;
  /** After this line's discount. */
  total: number;
  unit_cost: number;
  serials: string[] | null;
}

export interface Payment {
  id: string;
  document_id: string;
  method: PaymentMethod;
  amount: number;
  created_at: string;
}

export interface Reminder {
  id: string;
  document_id: string;
  created_at: string;
}

/** Any document the shop issues. A till sale is an invoice paid on the spot. */
export interface ShopDocument {
  id: string;
  type: DocumentType;
  year: number;
  number: number;
  /** The document this one was made from. */
  source_id: string | null;
  deal_id: string | null;
  contact_id: string | null;
  company_id: string | null;
  customer_name: string | null;
  due_date: string | null;
  notes: string | null;
  /** Before any discount. */
  gross: number;
  /** The money taken off the total, after the discounts on lines; discount_value is what was typed. */
  discount: number;
  discount_value: number;
  discount_unit: DiscountUnit;
  /** Prices include tax; this is the rate to show on the document. */
  tax_rate: number;
  total: number;
  paid: number;
  owed: number;
  deliver_to: string | null;
  vehicle: string | null;
  route: string | null;
  /** 'invoiced': a quote, order or delivery note that invoice_id charged for. 'cancelled': an invoice with a credit note. */
  status: 'issued' | 'invoiced' | 'cancelled';
  invoice_id: string | null;
  /** For a delivery or transport note: the order, quote or first note whose goods it brings. */
  origin_id?: string | null;
  /** Tells a retry from another sale with the same id. Only the database and the demo use it. */
  sent?: string | null;
  created_at: string;
}

/** How much of a quote, order or note an invoice charged for. */
export interface DocumentCharge {
  id: string;
  invoice_id: string;
  document_id: string;
  product_id: string | null;
  name: string;
  quantity: number;
}

/** What a document still has to charge or deliver, one row per product. */
export type LeftOn = Pick<DocumentCharge, 'document_id' | 'product_id' | 'name' | 'quantity'>;

export type DocumentWithDetails = ShopDocument & {
  contacts: Pick<Contact, 'id' | 'phone' | 'email'> | null;
  companies: Pick<Company, 'id' | 'phone'> | null;
  document_items: DocumentItem[];
  payments: Payment[];
  reminders: Reminder[];
};

export interface StockMovement {
  id: string;
  product_id: string;
  document_id: string | null;
  delivery_id: string | null;
  change: number;
  reason: 'sale' | 'refund' | 'restock' | 'correction' | 'removal' | 'count' | 'delivery' | 'import';
  note: string | null;
  stock_after: number | null;
  created_at: string;
}
export type StockMovementWithLinks = StockMovement & {
  documents: Pick<ShopDocument, 'id' | 'type' | 'year' | 'number' | 'customer_name'> | null;
  deliveries: Pick<Delivery, 'id' | 'year' | 'number' | 'supplier_name'> | null;
};

/** Goods that arrived from a supplier. */
export interface Delivery {
  id: string;
  year: number;
  number: number;
  supplier_id: string | null;
  supplier_name: string | null;
  supplier_invoice: string | null;
  total: number;
  paid: boolean;
  sent?: string | null;
  created_at: string;
}

export interface DeliveryItem {
  id: string;
  delivery_id: string;
  position: number;
  product_id: string | null;
  name: string;
  reference: string | null;
  quantity: number;
  unit_cost: number;
  unit_price: number;
}
export type DeliveryWithItems = Delivery & { delivery_items: DeliveryItem[] };

export interface ProductImport {
  id: string;
  added: number;
  updated: number;
  undone_at: string | null;
  created_at: string;
}

export interface ProductImportRow {
  id: string;
  import_id: string;
  product_id: string;
  is_new: boolean;
  old_price: number | null;
  old_cost: number | null;
  new_price: number;
  new_cost: number;
}

export interface DayClosing {
  id: string;
  day: string;
  opening: number;
  cash_sales: number;
  taken_out: number;
  expected: number;
  counted: number;
  /** Below zero: money is missing. */
  difference: number;
  created_at: string;
}

export interface CashDay {
  cash_sales: number;
  /** What was counted at the previous closing, to suggest this morning's amount. */
  last_counted: number | null;
  closing: DayClosing | null;
}

export interface ShopSummary {
  days: Array<{ day: string; total: number; sales: number; profit: number }>;
  owed: number;
  unpaid: number;
  low_stock: number;
  top: Array<{ product_id: string | null; name: string; quantity: number; total: number }>;
}

export interface ShopReport {
  sold: number;
  sales: number;
  profit: number;
  /** Best sellers first. */
  products: Array<{ product_id: string | null; name: string; reference: string | null; quantity: number; total: number; profit: number }>;
  /** 'credit' is what is still owed on these sales, so the list adds up to `sold`. */
  methods: Array<{ method: PaymentMethod | 'credit'; total: number }>;
}

export interface Debts {
  owed: number;
  late: number;
  invoices: number;
  late_invoices: number;
  /** Most urgent first. company_id is set only when there is no contact. */
  customers: Array<{
    contact_id: string | null;
    company_id: string | null;
    name: string | null;
    owed: number;
    late: number;
    invoices: number;
    due_date: string | null;
  }>;
}

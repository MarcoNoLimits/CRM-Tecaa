import type { Session, User } from '@supabase/supabase-js';
import { createDemoData, DEMO_USER_ID, type DemoData } from './data';
import { checkProduct, NEW_PRODUCT, runShopFunction } from './shop';
import { DEMO_DATA_KEY, exitDemo } from './mode';
import type { Product } from '../../types/schema';

// An in-memory stand-in for the parts of supabase-js the app uses. It supports the
// same chained calls, joins and foreign-key behaviour as the real `crm` schema.

type Table = keyof DemoData;
type Row = Record<string, unknown> & { id: string };
type Result = { data: unknown; error: Error | null };

const RELATIONS: Partial<Record<Table, Partial<Record<Table, string>>>> = {
  contacts: { companies: 'company_id' },
  deals: { contacts: 'contact_id', companies: 'company_id', pipeline_stages: 'stage_id' },
  activities: { contacts: 'contact_id', companies: 'company_id', deals: 'deal_id' },
  tasks: { profiles: 'assignee_id', contacts: 'contact_id', companies: 'company_id' },
  documents: { contacts: 'contact_id', companies: 'company_id' },
  stock_movements: { documents: 'document_id', deliveries: 'delivery_id' },
  serials: { documents: 'document_id' },
};

/** Lists attached to a row: documents come with their lines, payments and reminders. */
const CHILDREN: Partial<Record<Table, Partial<Record<Table, string>>>> = {
  documents: { document_items: 'document_id', payments: 'document_id', reminders: 'document_id' },
  deliveries: { delivery_items: 'delivery_id' },
};

const DEFAULTS: Partial<Record<Table, Record<string, unknown>>> = {
  contacts: { status: 'active', payment_days: null, credit_limit: null, usual_discount: 0 },
  companies: { phone: null, payment_days: null, credit_limit: null, usual_discount: 0 },
  deals: { status: 'open' },
  tasks: { status: 'todo', priority: 'medium' },
  pipeline_stages: { probability: 0, outcome: 'open' },
  products: NEW_PRODUCT,
  suppliers: { phone: null },
};

/** What happens to linked rows when a row is deleted, mirroring the SQL schema. */
const ON_DELETE: Partial<Record<Table, Array<[table: Table, column: string, action: 'null' | 'cascade']>>> = {
  companies: [
    ['contacts', 'company_id', 'null'],
    ['deals', 'company_id', 'null'],
    ['tasks', 'company_id', 'null'],
    ['documents', 'company_id', 'null'],
    ['activities', 'company_id', 'cascade'],
  ],
  contacts: [
    ['deals', 'contact_id', 'null'],
    ['tasks', 'contact_id', 'null'],
    ['documents', 'contact_id', 'null'],
    ['activities', 'contact_id', 'cascade'],
  ],
  deals: [
    ['tasks', 'deal_id', 'null'],
    ['documents', 'deal_id', 'null'],
    ['activities', 'deal_id', 'cascade'],
  ],
  pipeline_stages: [['deals', 'stage_id', 'null']],
  products: [
    ['document_items', 'product_id', 'null'],
    ['document_charges', 'product_id', 'null'],
    ['stock_movements', 'product_id', 'cascade'],
    ['serials', 'product_id', 'cascade'],
    ['delivery_items', 'product_id', 'null'],
    ['product_import_rows', 'product_id', 'cascade'],
  ],
  suppliers: [
    ['products', 'supplier_id', 'null'],
    ['deliveries', 'supplier_id', 'null'],
  ],
};

function load(): DemoData {
  try {
    const saved = sessionStorage.getItem(DEMO_DATA_KEY);
    if (saved) return JSON.parse(saved) as DemoData;
  } catch {
    // Fall through to fresh data.
  }
  return createDemoData();
}

let store: DemoData | null = null;
const db = () => {
  store ??= load();
  return store;
};
const rows = (table: Table) => db()[table] as unknown as Row[];

function save() {
  try {
    sessionStorage.setItem(DEMO_DATA_KEY, JSON.stringify(db()));
  } catch {
    // Changes still last until the page is reloaded.
  }
}

function setRows(table: Table, next: Row[]) {
  (db() as unknown as Record<Table, Row[]>)[table] = next;
}

function remove(table: Table, ids: Set<string>) {
  if (ids.size === 0) return;
  setRows(table, rows(table).filter((row) => !ids.has(row.id)));
  for (const [child, column, action] of ON_DELETE[table] ?? []) {
    const linked = (row: Row) => ids.has(row[column] as string);
    if (action === 'cascade') remove(child, new Set(rows(child).filter(linked).map((row) => row.id)));
    else setRows(child, rows(child).map((row) => (linked(row) ? { ...row, [column]: null } : row)));
  }
}

const matchesLike = (value: unknown, pattern: string) =>
  String(value ?? '').toLowerCase().includes(pattern.replace(/%/g, '').toLowerCase());

/** Postgres order: NULL counts as the largest value. */
function compare(x: string | number | null, y: string | number | null): number {
  if (x === y) return 0;
  if (x == null) return 1;
  if (y == null) return -1;
  return typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
}

class DemoQuery implements PromiseLike<Result> {
  private action: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: Record<string, unknown>[] = [];
  private filters: Array<(row: Row) => boolean> = [];
  private sort: Array<{ column: string; ascending: boolean }> = [];
  private from = 0;
  private to = Number.POSITIVE_INFINITY;
  private one = false;

  constructor(private table: Table) {}

  select(_columns?: string) {
    return this;
  }
  insert(payload: Record<string, unknown> | Record<string, unknown>[]) {
    this.action = 'insert';
    this.payload = Array.isArray(payload) ? payload : [payload];
    return this;
  }
  update(payload: Record<string, unknown>) {
    this.action = 'update';
    this.payload = [payload];
    return this;
  }
  delete() {
    this.action = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }
  neq(column: string, value: unknown) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }
  is(column: string, value: null) {
    this.filters.push((row) => (row[column] ?? null) === value);
    return this;
  }
  not(column: string, _operator: 'is', value: null) {
    this.filters.push((row) => (row[column] ?? null) !== value);
    return this;
  }
  gte(column: string, value: string) {
    this.filters.push((row) => row[column] != null && String(row[column]) >= value);
    return this;
  }
  lt(column: string, value: string) {
    this.filters.push((row) => row[column] != null && String(row[column]) < value);
    return this;
  }
  gt(column: string, value: number) {
    this.filters.push((row) => Number(row[column]) > value);
    return this;
  }
  limit(count: number) {
    this.to = count - 1;
    return this;
  }
  range(from: number, to: number) {
    this.from = from;
    this.to = to;
    return this;
  }
  ilike(column: string, pattern: string) {
    this.filters.push((row) => matchesLike(row[column], pattern));
    return this;
  }
  /** Supports the `column.ilike.%text%,column.eq.value` form used by search. */
  or(expression: string) {
    const parts = expression.split(',').map((part) => /^(\w+)\.(ilike|eq)\.(.*)$/.exec(part) ?? []);
    this.filters.push((row) =>
      parts.some(([, column, operator, value]) =>
        operator === 'eq' ? String(row[column]) === value : matchesLike(row[column], value ?? ''),
      ),
    );
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.sort.push({ column, ascending: options?.ascending ?? true });
    return this;
  }
  single() {
    this.one = true;
    return this;
  }

  // biome-ignore lint/suspicious/noThenProperty: a query is awaited directly, as in supabase-js
  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .catch((error: Error): Result => ({ data: null, error }))
      .then(onFulfilled, onRejected);
  }

  private run(): Result {
    const matches = (row: Row) => this.filters.every((filter) => filter(row));
    const now = new Date().toISOString();
    let result: Row[];

    if (this.action === 'insert') {
      result = this.payload.map((values) => {
        const row = this.check({
          created_at: now,
          updated_at: now,
          ...DEFAULTS[this.table],
          ...values,
          id: (values.id as string | undefined) ?? crypto.randomUUID(),
        });
        setRows(this.table, [...rows(this.table), row]);
        return row;
      });
      save();
    } else if (this.action === 'update') {
      result = [];
      setRows(
        this.table,
        rows(this.table).map((row) => {
          if (!matches(row)) return row;
          const next = this.check({ ...row, ...this.payload[0], updated_at: now });
          result.push(next);
          return next;
        }),
      );
      save();
    } else {
      result = rows(this.table).filter(matches);
      if (this.action === 'delete') {
        remove(this.table, new Set(result.map((row) => row.id)));
        save();
        return { data: null, error: null };
      }
    }

    if (this.sort.length) {
      result = [...result].sort((a, b) => {
        for (const { column, ascending } of this.sort) {
          const order = compare(a[column] as string | number | null, b[column] as string | number | null);
          if (order !== 0) return ascending ? order : -order;
        }
        return 0;
      });
    }
    result = result.slice(this.from, this.to + 1);

    const joined = result.map((row) => this.join(row));
    if (!this.one) return { data: joined, error: null };
    return joined[0] ? { data: joined[0], error: null } : { data: null, error: new Error('Not found') };
  }

  /** What triggers and unique indexes do in the database. */
  private check(row: Row): Row {
    if (this.table === 'products') return checkProduct(db(), row as unknown as Product) as unknown as Row;
    if (this.table === 'suppliers' && rows('suppliers').some((other) => other.name === row.name && other.id !== row.id)) {
      throw new Error('This supplier already exists');
    }
    if (this.table === 'orgs' && rows('documents').length > 0 && rows('orgs').some((org) => org.id === row.id && org.currency !== row.currency)) {
      throw new Error('The currency can no longer be changed');
    }
    return row;
  }

  private join(row: Row) {
    const extra: Record<string, unknown> = {};
    for (const [target, column] of Object.entries(RELATIONS[this.table] ?? {})) {
      extra[target] = rows(target as Table).find((other) => other.id === row[column]) ?? null;
    }
    for (const [child, column] of Object.entries(CHILDREN[this.table] ?? {})) {
      extra[child] = rows(child as Table).filter((other) => other[column] === row.id);
    }
    return { ...row, ...extra };
  }
}

const user = {
  id: DEMO_USER_ID,
  email: 'demo@tecaa.example',
  user_metadata: { full_name: 'Awa Diarra' },
  app_metadata: {},
  aud: 'demo',
  created_at: new Date(0).toISOString(),
} as User;
const session = { user, access_token: '', refresh_token: '', expires_in: 0, token_type: 'bearer' } as Session;

export const demoClient = {
  from: (table: Table) => new DemoQuery(table),
  rpc: async (name: string, args: Record<string, unknown>): Promise<Result> => {
    try {
      const data = runShopFunction(db(), name, args);
      save();
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as Error };
    }
  },
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signOut: async () => {
      exitDemo();
      return { error: null };
    },
  },
};

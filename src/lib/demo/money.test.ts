// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, USERS } from '../../test/postgres';
import type { Contact, LeftOn, ShopReport } from '../../types/schema';
import { createDemoData, type DemoData } from './data';
import { checkProduct, NEW_PRODUCT, runShopFunction } from './shop';

// Goods are charged once and money is counted once, in the database and in the demo alike:
// orders taken in parts, credit notes, answers lost on the way, and amounts the currency does not have.

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const RICE = id(901);
const OIL = id(902);
const AWA = id(903);
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const pg = await createDatabase();
let demo: DemoData;

/** Every test starts from the same two products in an empty shop. */
beforeEach(async () => {
  await pg.db.exec(`
    TRUNCATE crm.documents, crm.products, crm.contacts, crm.deliveries, crm.product_imports, crm.day_closings CASCADE;
    INSERT INTO crm.products (id, org_id, name, price, cost) SELECT v.id::UUID, o.id, v.name, v.price, v.cost FROM crm.orgs o,
      (VALUES ('${RICE}', 'Riz', 1000, 600), ('${OIL}', 'Huile', 333, 200)) v (id, name, price, cost) WHERE o.name = 'TECAA';
  `);
  await pg.as(USERS.shop, `INSERT INTO crm.contacts (id, first_name, last_name) VALUES ('${AWA}', 'Awa', 'Traoré')`);
  const now = new Date().toISOString();
  demo = Object.fromEntries(Object.keys(createDemoData()).map((table) => [table, []])) as unknown as DemoData;
  demo.orgs = [{ id: 'org', name: 'TECAA', currency: 'XOF', phone: null, address: null, tax_id: null, tax_rate: 18, receipt_note: null }];
  demo.contacts = [{ id: AWA, first_name: 'Awa', last_name: 'Traoré', company_id: null, payment_days: null, credit_limit: null, usual_discount: 0 } as Contact];
  for (const [product, name, price, cost] of [[RICE, 'Riz', 1000, 600], [OIL, 'Huile', 333, 200]] as const) {
    demo.products.push(checkProduct(demo, { ...NEW_PRODUCT, id: product, name, price, cost, created_at: now, updated_at: now }));
  }
});

/** The answer of both sides, or what both refused with. */
async function both<T = unknown>(name: string, args: Record<string, unknown>): Promise<{ value?: T; copy?: T; error?: string }> {
  const attempt = async (run: () => unknown): Promise<{ value?: T; error?: string }> => {
    try {
      return { value: (await run()) as T };
    } catch (error) {
      return { error: (error as Error).message };
    }
  };
  const real = await attempt(() => pg.rpc(USERS.shop, name, args));
  const copy = await attempt(() => runShopFunction(demo, name, args));
  expect(copy.error, `${name} ${JSON.stringify(args)}`).toBe(real.error);
  return { ...real, copy: copy.value };
}

const rice = (quantity: number, extra: object = {}) => ({ product_id: RICE, name: 'Riz', quantity, unit_price: 1000, ...extra });
const make = (n: number, p_type: string, quantity: number, extra: object = {}) =>
  both('create_document', { p_id: id(n), p_type, p_items: [rice(quantity)], p_contact: AWA, ...extra });
const cancel = async (n: number) => {
  // Each side gives the credit note its own id.
  expect((await both('cancel_invoice', { p_document: id(n), p_reason: 'Retour' })).error).toBeUndefined();
};

async function statusOf(n: number) {
  const [row] = await pg.as(USERS.shop, 'SELECT status FROM crm.documents WHERE id = $1', [id(n)]);
  expect(demo.documents.find((doc) => doc.id === id(n))?.status).toBe(row.status);
  return row.status;
}
async function left(p_type: string, ...numbers: number[]) {
  const { value, copy } = await both<LeftOn[]>('left_on', { p_documents: numbers.map(id), p_type });
  const counts = (rows: LeftOn[] = []) => rows.map((row) => Number(row.quantity));
  expect(counts(copy)).toEqual(counts(value));
  return counts(value);
}
async function stock() {
  const [row] = await pg.as(USERS.shop, 'SELECT stock FROM crm.products WHERE id = $1', [RICE]);
  expect(demo.products.find((product) => product.id === RICE)?.stock).toBe(Number(row.stock));
  return Number(row.stock);
}

describe('an order taken in several times', () => {
  it('stays open until living invoices cover it, and proposes what remains', async () => {
    await make(1, 'order', 10);
    await make(2, 'delivery_note', 4, { p_source: id(1) });
    expect(await left('delivery_note', 1)).toEqual([6]);
    await make(3, 'invoice', 4, { p_sources: [id(2)] });
    expect([await statusOf(1), await statusOf(2), await left('invoice', 1)]).toEqual(['issued', 'invoiced', [6]]);
    expect((await make(4, 'invoice', 10, { p_source: id(1) })).error).toBe('Some of these products were already invoiced');
    await make(4, 'invoice', 6, { p_source: id(1) });
    expect([await statusOf(1), await left('invoice', 1)]).toEqual(['invoiced', [0]]);
  });

  it('opens again after a credit note, for those pieces only', async () => {
    await make(1, 'order', 10);
    await make(2, 'invoice', 4, { p_source: id(1) });
    await make(3, 'invoice', 6, { p_source: id(1) });
    await cancel(2);
    expect([await statusOf(1), await left('invoice', 1)]).toEqual(['issued', [4]]);
    expect((await make(4, 'invoice', 5, { p_source: id(1) })).error).toBe('Some of these products were already invoiced');
    await make(4, 'invoice', 4, { p_source: id(1) });
    expect(await statusOf(1)).toBe('invoiced');
  });

  it('is not charged a second time through the quote it came from', async () => {
    await make(1, 'quote', 10);
    await make(2, 'order', 10, { p_source: id(1) });
    await make(3, 'invoice', 10, { p_source: id(2) });
    expect(await left('invoice', 1)).toEqual([0]);
    expect((await make(4, 'invoice', 10, { p_source: id(1) })).error).toBeDefined();
  });

  it('does not charge again for a note made from an invoice', async () => {
    await make(1, 'invoice', 3);
    await make(2, 'delivery_note', 3, { p_source: id(1) });
    expect(await statusOf(2)).toBe('invoiced');
    expect((await make(3, 'invoice', 3, { p_sources: [id(2)] })).error).toBe('This document was already invoiced');
  });
});

describe('an answer lost on the way', () => {
  it('keeps the first sale and refuses another one under its id', async () => {
    expect((await make(1, 'invoice', 2)).value).toBe((await make(1, 'invoice', 2)).value);
    expect((await make(1, 'invoice', 3)).error).toBe('This document was already saved with other contents');
    expect(await stock()).toBe(-2);
  });

  it('takes a payment once', async () => {
    await make(1, 'invoice', 5);
    const payment = { p_id: id(50), p_document: id(1), p_method: 'cash', p_amount: 1000 };
    await both('add_payment', payment);
    await both('add_payment', payment);
    const [{ owed }] = await pg.as(USERS.shop, 'SELECT owed FROM crm.documents');
    expect([Number(owed), Number(demo.documents[0].owed)]).toEqual([4000, 4000]);
  });

  it('changes the stock and imports a list once', async () => {
    const change = { p_id: id(60), p_product: RICE, p_change: 7, p_reason: 'restock' };
    await both('adjust_stock', change);
    await both('adjust_stock', change);
    expect(await stock()).toBe(7);
    const list = { p_id: id(61), p_rows: [{ name: 'Savon', price: 500, quantity: 3 }] };
    const first = await both('import_products', list);
    expect((await both('import_products', list)).value).toEqual(first.value);
    expect(demo.products).toHaveLength(3);
    expect(await pg.as(USERS.shop, 'SELECT id FROM crm.products')).toHaveLength(3);
  });
});

describe('what the shop refuses', () => {
  it('cents in francs', async () => {
    await make(1, 'invoice', 5);
    expect((await both('add_payment', { p_document: id(1), p_method: 'cash', p_amount: 100.5 })).error).toBe('Invalid amount');
    expect((await both('add_payment', { p_document: id(1), p_method: 'cheque', p_amount: 100 })).error).toBe('Choose a payment method');
    const [{ day }] = await pg.as(USERS.shop, 'SELECT (NOW() AT TIME ZONE $1)::DATE::TEXT AS day', [ZONE]);
    expect((await both('close_day', { p_day: day, p_opening: 0.5, p_taken_out: 0, p_counted: 0, p_timezone: ZONE })).error).toBe('Invalid amount');
  });

  it('another currency once a document exists', async () => {
    const change = (code: string) => pg.as(USERS.shop, `UPDATE crm.orgs SET currency = '${code}' WHERE name = 'TECAA'`);
    await change('EUR');
    await change('XOF');
    await make(1, 'quote', 1);
    await expect(change('EUR')).rejects.toThrow('The currency can no longer be changed');
  });

  it('the same product twice in a list, and undoing an older import', async () => {
    const row = { product_id: RICE, name: 'Riz', price: 1100 };
    expect((await both('import_products', { p_rows: [row, { ...row, price: 1200 }] })).error).toBe('The same product is there twice');
    await both('import_products', { p_id: id(70), p_rows: [row] });
    await both('import_products', { p_id: id(71), p_rows: [{ ...row, price: 1200 }] });
    expect((await both('undo_import', { p_import: id(70) })).error).toBe('Only the latest import can be undone');
    await both('undo_import', { p_import: id(71) });
    await both('undo_import', { p_import: id(70) });
    expect(demo.products.find((product) => product.id === RICE)?.price).toBe(1000);
  });
});

it('reports a renamed product on one line and two namesakes on two', async () => {
  await make(1, 'invoice', 1);
  await make(2, 'invoice', 2, { p_items: [rice(2, { name: 'Riz long' }), { product_id: OIL, name: 'Riz', quantity: 3, unit_price: 333 }] });
  const [{ day }] = await pg.as(USERS.shop, 'SELECT (NOW() AT TIME ZONE $1)::DATE::TEXT AS day', [ZONE]);
  const { value, copy } = await both<ShopReport>('shop_report', { p_from: day, p_to: day, p_timezone: ZONE });
  expect(copy).toEqual(value);
  expect(value?.products.map((product) => [product.product_id, Number(product.quantity)]).sort()).toEqual([[RICE, 3], [OIL, 3]].sort());
});

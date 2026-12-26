// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, USERS } from '../../test/postgres';
import type { Contact } from '../../types/schema';
import { createDemoData, type DemoData } from './data';
import { checkProduct, NEW_PRODUCT, runShopFunction } from './shop';

// The same day of business, run through the real SQL functions and through the demo's copy of them.
// Every total, limit, stock change and refusal has to come out the same.

type Rows = Record<string, unknown>[];
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let pg: Awaited<ReturnType<typeof createDatabase>>;
const demo = Object.fromEntries(Object.keys(createDemoData()).map((table) => [table, []])) as unknown as DemoData;
const product: Record<string, string> = {};
const person: Record<string, string> = {};

/** NUMERIC columns arrive as text and dates as Date objects. */
const plain = (value: unknown): unknown =>
  typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
const tidy = (rows: Rows) => rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, plain(value)])));
const only = (rows: unknown[], columns: string[]) =>
  (rows as Rows).map((row) => Object.fromEntries(columns.map((column) => [column, row[column] ?? null])));

/** Runs a function on both sides and checks that both accept it, or both refuse it with the same words. */
async function both(name: string, args: Record<string, unknown>) {
  const attempt = async (run: () => unknown) => {
    try {
      return { value: await run() };
    } catch (error) {
      return { error: (error as Error).message };
    }
  };
  const real = await attempt(() => pg.rpc(USERS.shop, name, args));
  const copy = await attempt(() => runShopFunction(demo, name, args));
  expect(copy.error, `${name} ${JSON.stringify(args)}`).toBe(real.error);
  await sameState();
  return { real: real.value, copy: copy.value, error: real.error };
}

const COMPARED: Array<[table: keyof DemoData, columns: string[], order: string]> = [
  ['products', ['reference', 'category', 'price', 'cost', 'stock', 'supplier_id'], 'reference'],
  [
    'documents',
    ['type', 'number', 'customer_name', 'gross', 'discount', 'discount_value', 'discount_unit', 'total', 'paid', 'owed', 'status', 'due_date', 'deliver_to', 'vehicle', 'route'],
    'type, number',
  ],
  ['document_charges', ['name', 'quantity'], 'name, quantity'],
  ['payments', ['method', 'amount'], 'amount, method'],
  ['deliveries', ['number', 'supplier_name', 'supplier_invoice', 'total', 'paid'], 'number'],
  ['delivery_items', ['name', 'reference', 'quantity', 'unit_cost', 'unit_price'], 'name, quantity'],
  ['serials', ['product_id', 'serial'], 'serial'],
  ['reminders', ['document_id'], 'document_id'],
  ['day_closings', ['day', 'opening', 'cash_sales', 'taken_out', 'expected', 'counted', 'difference'], 'day'],
  ['product_imports', ['added', 'updated'], 'added, updated'],
];
const byText = (rows: Rows) => rows.map((row) => JSON.stringify(row)).sort();

async function sameState() {
  for (const [table, columns, order] of COMPARED) {
    const dates = columns.map((column) => (column === 'due_date' || column === 'day' ? `${column}::TEXT AS ${column}` : column));
    const real = tidy(await pg.as(USERS.shop, `SELECT ${dates.join(', ')} FROM crm.${table} ORDER BY ${order}`));
    expect(byText(only(demo[table], columns)), table).toEqual(byText(real));
  }
  const lines = tidy(
    await pg.as(
      USERS.shop,
      `SELECT d.type, d.number, i.position, i.name, i.reference, i.quantity, i.list_price, i.unit_price, i.discount_value, i.discount_unit,
         i.discount, i.total, i.unit_cost, ARRAY_TO_STRING(i.serials, ' ') AS serials
       FROM crm.document_items i JOIN crm.documents d ON d.id = i.document_id`,
    ),
  );
  const copied = demo.document_items.map((item) => {
    const doc = demo.documents.find((d) => d.id === item.document_id);
    return { ...item, type: doc?.type, number: doc?.number, serials: item.serials?.join(' ') ?? null };
  });
  expect(byText(only(copied, Object.keys(lines[0] ?? {})))).toEqual(byText(lines));
  const moves = tidy(
    await pg.as(USERS.shop, 'SELECT p.reference, m.change, m.reason, m.note, m.stock_after FROM crm.stock_movements m JOIN crm.products p ON p.id = m.product_id'),
  );
  const copiedMoves = demo.stock_movements.map((move) => ({ ...move, reference: demo.products.find((p) => p.id === move.product_id)?.reference }));
  expect(byText(only(copiedMoves, ['reference', 'change', 'reason', 'note', 'stock_after']))).toEqual(byText(moves));
}

async function sameAnswer(name: string, args: Record<string, unknown>) {
  const real = await pg.rpc(USERS.shop, name, args);
  expect(runShopFunction(demo, name, args), name).toEqual(real);
  return real;
}

beforeAll(async () => {
  pg = await createDatabase();
  demo.orgs = [{ id: 'org', name: 'TECAA', currency: 'XOF', phone: null, address: null, tax_id: null, tax_rate: 18, receipt_note: null }];
  const now = new Date().toISOString();
  for (const [key, name, price, cost, serials] of [
    ['key64', 'Clé USB 64 Go', 14500, 12600, false],
    ['key32', 'Clé USB 32 Go', 5900, 4900, false],
    ['ink', 'Encre noire 70 ml', 6500, 5400, false],
    ['earphones', 'Écouteurs', 333, 200, false],
    ['phone', 'Téléphone', 68000, 55000, true],
  ] as const) {
    const [row] = await pg.as(USERS.shop, 'INSERT INTO crm.products (name, price, cost, has_serials) VALUES ($1, $2, $3, $4) RETURNING id', [name, price, cost, serials]);
    product[key] = row.id;
    demo.products.push(checkProduct(demo, { ...NEW_PRODUCT, id: row.id, name, price, cost, has_serials: serials, created_at: now, updated_at: now }));
  }
  const [company] = await pg.as(USERS.shop, `INSERT INTO crm.companies (name, credit_limit) VALUES ('Cybercafé Badala', 60000) RETURNING *`);
  person.company = company.id;
  demo.companies.push({ ...company, credit_limit: 60000 });
  for (const [key, first, last, days, limit, companyId] of [
    ['awa', 'Awa', 'Traoré', 15, 50000, null],
    ['moussa', 'Moussa', 'Diarra', null, null, null],
    ['chef', 'Oumar', 'Koné', null, null, company.id],
  ] as const) {
    const [row] = await pg.as(
      USERS.shop,
      'INSERT INTO crm.contacts (first_name, last_name, payment_days, credit_limit, company_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [first, last, days, limit, companyId],
    );
    person[key] = row.id;
    demo.contacts.push({ ...row, credit_limit: limit } as Contact);
  }
  const [supplier] = await pg.as(USERS.shop, `INSERT INTO crm.suppliers (name) VALUES ('Grossiste') RETURNING *`);
  person.supplier = supplier.id;
  demo.suppliers.push(supplier);
}, 60_000);

const line = (key: string, quantity: number, unit_price: number, extra: object = {}) => ({ product_id: product[key], name: key, quantity, unit_price, ...extra });
const invoice = (n: number, args: Record<string, unknown>) => both('create_document', { p_id: id(n), p_type: 'invoice', ...args });

describe('the demo follows the same rules as the database', () => {
  it('gives the same references', async () => {
    await sameState();
    expect(demo.products.map((p) => p.reference)).toEqual(['CLE-001', 'CLE-002', 'ENC-001', 'ECO-001', 'TEL-001']);
  });

  it('receives goods and changes both prices', async () => {
    const delivery = {
      p_id: id(1),
      p_supplier: person.supplier,
      p_supplier_invoice: 'F-77',
      p_items: [
        { product_id: product.key64, quantity: 30, unit_cost: 12700, unit_price: 14600 },
        { product_id: product.ink, quantity: 20.5, unit_cost: 5400.5 },
        { product_id: product.earphones, quantity: 100, unit_cost: 200, unit_price: 333 },
        { product_id: product.phone, quantity: 2, unit_cost: 55000, unit_price: 68000, serials: ['T1', ' T2 '] },
      ],
      p_paid: false,
    };
    await both('receive_delivery', delivery);
    // Sent twice: nothing is added again. Another delivery with the same id is refused.
    await both('receive_delivery', delivery);
    expect((await both('receive_delivery', { ...delivery, p_items: delivery.p_items.slice(1) })).error).toBe('This delivery was already saved with other contents');
    await both('pay_delivery', { p_delivery: id(1) });
    expect((await both('pay_delivery', { p_delivery: id(1) })).error).toBe('This delivery is already paid');
    expect((await both('receive_delivery', { p_items: [] })).error).toBe('The delivery is empty');
    expect((await both('receive_delivery', { p_items: [{ product_id: product.phone, quantity: 1, unit_cost: 1, serials: ['T1'] }] })).error).toBe(
      'This serial number already exists',
    );
    expect(demo.products[0]).toMatchObject({ stock: 30, cost: 12700, price: 14600, supplier_id: person.supplier });
  });

  it('works out discounts on lines and on the total', async () => {
    await invoice(10, {
      p_items: [
        line('key64', 2, 14000, { discount: 5, discount_unit: 'percent' }),
        line('earphones', 3, 333, { discount: 12.5, discount_unit: 'percent' }),
        line('ink', 1.5, 6500, { discount: 250, discount_unit: 'amount' }),
      ],
      p_discount: 7,
      p_discount_unit: 'percent',
      p_paid: 34000,
      p_method: 'cash',
      p_contact: person.moussa,
    });
    expect(demo.documents[0]).toMatchObject({ gross: 38749, total: 34386, discount: 2588, owed: 386 });
    expect(demo.document_items[0]).toMatchObject({ list_price: 14600, unit_price: 14000, discount: 1400, total: 26600 });
    expect((await invoice(11, { p_items: [line('ink', 1, 6500, { discount: 101, discount_unit: 'percent' })] })).error).toBe('The discount is larger than the total');
    expect((await invoice(11, { p_items: [line('ink', 1, 6500, { discount: 6501 })] })).error).toBe('The discount is larger than the total');
    expect((await invoice(11, { p_items: [line('ink', 1, 6500, { discount: -1 })] })).error).toBe('Invalid discount');
    expect((await invoice(11, { p_items: [line('ink', 1, 6500)], p_discount: 7000 })).error).toBe('The discount is larger than the total');
  });

  it('records a sale once, however often it is sent', async () => {
    const sale = { p_items: [line('ink', 1, 6500)], p_paid: 6500, p_method: 'orange_money' };
    await invoice(12, sale);
    const stock = demo.products[2].stock;
    expect((await invoice(12, sale)).real).toBe(id(12));
    expect(demo.products[2].stock).toBe(stock);
    expect((await invoice(12, { ...sale, p_method: 'cash' })).error).toBe('This document was already saved with other contents');
  });

  it('refuses the same mistakes', async () => {
    expect((await invoice(13, { p_items: [] })).error).toBe('The document is empty');
    expect((await invoice(13, { p_items: [line('ink', 1, 6500)] })).error).toBe('Choose a customer');
    expect((await invoice(13, { p_items: [line('ink', 1, 6500)], p_paid: 7000, p_method: 'cash' })).error).toBe('Invalid amount paid');
    expect((await invoice(13, { p_items: [line('ink', 1, 6500)], p_paid: 6500 })).error).toBe('Choose a payment method');
    expect((await invoice(13, { p_items: [line('ink', 1, 6500)], p_contact: id(999) })).error).toBe('Customer not found');
    expect((await both('create_document', { p_type: 'credit_note', p_items: [line('ink', 1, 1)] })).error).toBe('Unknown document type');
  });

  it('applies the payment delay and the credit limit', async () => {
    await invoice(20, { p_items: [line('key64', 3, 14600)], p_contact: person.awa });
    expect(demo.documents.find((d) => d.id === id(20))?.due_date).toBeTruthy();
    expect((await invoice(21, { p_items: [line('ink', 1, 6500)], p_contact: person.awa })).error).toBe('This goes over the credit limit');
    await invoice(21, { p_items: [line('ink', 1, 6500)], p_contact: person.awa, p_paid: 500, p_method: 'cash' });
    await invoice(22, { p_items: [line('ink', 1, 6500)], p_contact: person.awa, p_paid: 6500, p_method: 'cash' });
    await invoice(23, { p_items: [line('key64', 4, 14600)], p_contact: person.chef, p_company: person.company });
    expect((await invoice(24, { p_items: [line('ink', 1, 6500)], p_contact: person.chef, p_company: person.company })).error).toBe('This goes over the credit limit');
  });

  it('takes part payments and remembers reminders', async () => {
    await both('add_payment', { p_document: id(20), p_method: 'wave', p_amount: 20000 });
    expect((await both('add_payment', { p_document: id(20), p_method: 'wave', p_amount: 90000 })).error).toBe('This payment is more than what is owed');
    await both('log_reminder', { p_documents: [id(20), id(12)] });
    expect((await both('log_reminder', { p_documents: [id(12)] })).error).toBe('Document not found');
  });

  it('charges several delivery notes and their order on one invoice, once', async () => {
    const who = { p_contact: person.moussa };
    await both('create_document', { p_id: id(30), p_type: 'order', p_items: [line('key64', 4, 14600)], ...who });
    for (const n of [31, 32]) {
      await both('create_document', { p_id: id(n), p_type: 'delivery_note', p_items: [line('key64', 2, 14600)], p_source: id(30), p_deliver_to: ' Badala ', ...who });
    }
    await both('create_document', { p_id: id(33), p_type: 'transport_note', p_items: [line('ink', 1, 6500)], p_contact: person.awa, p_vehicle: 'BA 1', p_route: 'Kati' });
    const items = [line('key64', 4, 14600)];
    expect((await invoice(34, { p_items: items, p_sources: [id(31), id(33)], ...who })).error).toBe('These documents are for different customers');
    await invoice(34, { p_items: items, p_sources: [id(31), id(32)], ...who });
    expect(demo.documents.filter((d) => [id(30), id(31), id(32)].includes(d.id)).map((d) => d.status)).toEqual(['invoiced', 'invoiced', 'invoiced']);
    expect((await invoice(35, { p_items: items, p_source: id(30), ...who })).error).toBe('This document was already invoiced');
    await both('cancel_invoice', { p_document: id(34), p_reason: ' Erreur ' });
    expect(demo.documents.find((d) => d.id === id(30))?.status).toBe('issued');
    expect((await both('cancel_invoice', { p_document: id(34), p_reason: '' })).error).toBe('This invoice is already cancelled');
    await both('create_document', { p_id: id(36), p_type: 'delivery_note', p_items: items, p_source: id(20), p_contact: person.awa });
    expect(demo.documents.find((d) => d.id === id(36))?.status).toBe('invoiced');
  });

  it('keeps links inside one shop and refuses numbers that are not numbers', async () => {
    const [theirs] = await pg.as(USERS.otherShop, "INSERT INTO crm.companies (name) VALUES ('B') RETURNING id");
    await expect(
      pg.as(USERS.shop, "INSERT INTO crm.contacts (first_name, last_name, company_id) VALUES ('a', 'b', $1)", [theirs.id]),
    ).rejects.toThrow(/foreign key/);
    await expect(pg.rpc(USERS.shop, 'adjust_stock', { p_product: product.ink, p_change: 'NaN', p_reason: 'correction' })).rejects.toThrow(
      /check constraint/,
    );
    await pg.as(USERS.otherShop, 'DELETE FROM crm.companies WHERE id = $1', [theirs.id]);
  });

  it('sells each serial number once, until it comes back', async () => {
    const sell = (n: number, serials: string[], quantity = 1) =>
      invoice(n, { p_items: [line('phone', quantity, 68000, { serials })], p_paid: 68000 * quantity, p_method: 'cash' });
    expect((await sell(40, [])).error).toBe('Give one serial number for each piece');
    await sell(40, ['T1']);
    expect((await sell(41, ['T1'])).error).toBe('This serial number was already sold');
    await both('cancel_invoice', { p_document: id(40), p_reason: 'Panne' });
    await sell(41, ['T1', 'T9'], 2);
    // T1 is sold: only T2 and T3 can still leave the shop by hand.
    await both('receive_delivery', { p_items: [{ product_id: product.phone, quantity: 1, unit_cost: 55000, serials: ['T3'] }] });
    const lose = (p_serials: string[], p_change = -p_serials.length) =>
      both('adjust_stock', { p_product: product.phone, p_change, p_reason: 'removal', p_note: 'Volé', p_serials });
    expect((await lose(['T1'])).error).toBe('Give one serial number for each piece');
    expect((await lose(['T2'], -2)).error).toBeTruthy();
    expect((await lose(['T2'])).error).toBeFalsy();
  });

  it('changes stock by hand', async () => {
    await both('adjust_stock', { p_product: product.ink, p_change: 5, p_reason: 'restock' });
    await both('adjust_stock', { p_product: product.ink, p_change: -2, p_reason: 'removal', p_note: 'Flacons percés' });
    expect((await both('adjust_stock', { p_product: product.ink, p_change: -500, p_reason: 'removal' })).error).toBe('There is not that much in stock');
    expect((await both('adjust_stock', { p_product: product.ink, p_change: 2, p_reason: 'removal' })).error).toBe('Invalid stock change');
    await both('count_stock', { p_product: product.ink, p_counted: 11, p_note: '' });
    expect((await both('count_stock', { p_product: product.ink, p_counted: -1 })).error).toBe('Invalid stock change');
  });

  it('imports everything or nothing, and undoes it while unused', async () => {
    const rows = [
      { name: 'Souris', price: 500, cost: 360, quantity: 12, barcode: '2000000000017', category: 'Accessoires' },
      { name: 'Souris noire', price: 700, reference: 'noir-1' },
      { product_id: product.key32, name: 'x', price: 6100, cost: 5000, quantity: 99 },
    ];
    expect((await both('import_products', { p_rows: [...rows, { name: 'Copie', price: 1, reference: 'NOIR-1' }] })).error).toBe('Two products have the same reference or barcode');
    expect((await both('import_products', { p_rows: [...rows, { name: ' ', price: 1 }] })).error).toBe('A line has no name or no price');
    const undo = async (result: { real?: unknown; copy?: unknown }) => {
      const attempt = async (run: () => unknown) => {
        try {
          await run();
        } catch (error) {
          return (error as Error).message;
        }
      };
      const real = await attempt(() => pg.rpc(USERS.shop, 'undo_import', { p_import: (result.real as { id: string }).id }));
      expect(await attempt(() => runShopFunction(demo, 'undo_import', { p_import: (result.copy as { id: string }).id }))).toBe(real);
      await sameState();
      return real;
    };
    const first = await both('import_products', { p_rows: rows, p_update_prices: true });
    expect(first.real).toMatchObject({ added: 2, updated: 1 });
    // The type is saved with a new product. A product already there keeps its own, whatever the list says.
    const type = (name: string) => demo.products.find((p) => p.name === name)?.category;
    expect([type('Souris'), type('Souris noire')]).toEqual(['Accessoires', null]);
    await pg.as(USERS.shop, `UPDATE crm.products SET category = 'Stockage' WHERE id = $1`, [product.key32]);
    demo.products = demo.products.map((p) => (p.id === product.key32 ? { ...p, category: 'Stockage' } : p));
    for (const category of ['', null, 'Autre']) {
      const again = await both('import_products', { p_rows: [{ ...rows[2], category }], p_update_prices: true });
      expect(again.real).toMatchObject({ updated: 1 });
      expect(type('Clé USB 32 Go')).toBe('Stockage');
      expect(await undo(again)).toBeUndefined();
    }
    expect(await undo(first)).toBeUndefined();
    expect(await undo(first)).toBe('This import was already undone');
    expect((await both('import_products', { p_rows: [rows[2]], p_update_prices: false })).error).toBe('There is nothing to import');
  });

  it('closes the day and reports the same totals', async () => {
    const day = (await pg.as(USERS.shop, 'SELECT (NOW() AT TIME ZONE $1)::DATE::TEXT AS day', [ZONE]))[0].day;
    await both('close_day', { p_day: day, p_opening: 25000, p_taken_out: 10000, p_counted: 90000, p_timezone: ZONE });
    await both('close_day', { p_day: day, p_opening: 25000, p_taken_out: 0, p_counted: 90000, p_timezone: ZONE });
    expect((await both('close_day', { p_day: '2999-01-01', p_opening: 0, p_taken_out: 0, p_counted: 0, p_timezone: ZONE })).error).toBe('This day is not over yet');
    const report = await sameAnswer('shop_report', { p_from: day, p_to: day, p_timezone: ZONE });
    expect(report.methods.reduce((sum: number, method: { total: number }) => sum + method.total, 0)).toBe(report.sold);
    await sameAnswer('shop_summary', { p_days: 7, p_timezone: ZONE });
    await sameAnswer('debts', { p_today: '2999-01-01' });
    await sameAnswer('debts', { p_today: day });
  });
});

describe('one shop never sees or changes another', () => {
  const tables = ['document_charges', 'orgs', 'suppliers', 'products', 'serials', 'documents', 'document_items', 'payments', 'reminders', 'stock_movements', 'deliveries', 'delivery_items', 'product_imports', 'product_import_rows', 'day_closings', 'contacts', 'companies', 'sold_items'];

  it('hides every row', async () => {
    for (const table of tables) {
      expect(await pg.as(USERS.stranger, `SELECT * FROM crm.${table}`), table).toEqual([]);
      if (table !== 'orgs') expect(await pg.as(USERS.otherShop, `SELECT * FROM crm.${table}`), table).toEqual([]);
    }
  });

  it('refuses every function on its rows', async () => {
    const calls: Array<[name: string, args: Record<string, unknown>]> = [
      ['create_document', { p_type: 'invoice', p_items: [line('ink', 1, 1)], p_paid: 1, p_method: 'cash' }],
      ['create_document', { p_type: 'quote', p_items: [{ name: 'x', quantity: 1, unit_price: 1 }], p_contact: person.awa }],
      ['create_document', { p_type: 'invoice', p_items: [{ name: 'x', quantity: 1, unit_price: 1 }], p_paid: 1, p_method: 'cash', p_sources: [id(33)] }],
      ['add_payment', { p_document: id(20), p_method: 'cash', p_amount: 1 }],
      ['cancel_invoice', { p_document: id(20), p_reason: '' }],
      ['log_reminder', { p_documents: [id(20)] }],
      ['left_on', { p_documents: [id(30)], p_type: 'invoice' }],
      ['adjust_stock', { p_product: product.ink, p_change: 1, p_reason: 'restock' }],
      ['count_stock', { p_product: product.ink, p_counted: 1 }],
      ['receive_delivery', { p_items: [{ product_id: product.ink, quantity: 1, unit_cost: 1 }] }],
      ['receive_delivery', { p_items: [{ product_id: product.ink, quantity: 1, unit_cost: 1 }], p_supplier: person.supplier }],
      ['pay_delivery', { p_delivery: id(1) }],
      ['import_products', { p_rows: [{ product_id: product.ink, name: 'x', price: 1 }] }],
      ['undo_import', { p_import: id(1) }],
    ];
    for (const [name, args] of calls) {
      await expect(pg.rpc(USERS.otherShop, name, args), `${name}, other shop`).rejects.toThrow();
      await expect(pg.rpc(USERS.stranger, name, args), `${name}, stranger`).rejects.toThrow();
    }
    await sameState();
  });

  it('cannot point its products at another supplier, or write what only functions may', async () => {
    const mine = `INSERT INTO crm.products (name, price, supplier_id) VALUES ('x', 1, '${person.supplier}')`;
    await expect(pg.as(USERS.otherShop, mine)).rejects.toThrow();
    for (const sql of [
      'UPDATE crm.products SET stock = 1000',
      `INSERT INTO crm.day_closings (org_id, day) VALUES (crm.my_org(), '2020-01-01')`,
      'UPDATE crm.documents SET total = 0',
      'DELETE FROM crm.reminders',
      `SELECT crm.move_stock(crm.my_org(), '${product.ink}', 5, 'restock')`,
      `SELECT crm.cash_taken(crm.my_org(), '2020-01-01', 'UTC')`,
    ]) {
      await expect(pg.as(USERS.shop, sql), sql).rejects.toThrow();
    }
  });

  it('shows empty totals to another shop', async () => {
    const day = '2020-01-01';
    expect(await pg.rpc(USERS.otherShop, 'shop_report', { p_from: day, p_to: '2999-01-01', p_timezone: ZONE })).toMatchObject({ sold: 0, products: [] });
    expect(await pg.rpc(USERS.otherShop, 'debts', { p_today: day })).toMatchObject({ owed: 0, customers: [] });
    expect(await pg.rpc(USERS.otherShop, 'cash_day', { p_day: day, p_timezone: ZONE })).toEqual({ cash_sales: 0, last_counted: null, closing: null });
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import type { Company, ContactWithCompany, Debts, DocumentWithDetails } from '../types/schema';
import { companyRows, customerRows, debtOf, delayText, discountText, matches, purchases, splitName } from './customers';
import { useLanguageStore } from './i18n';

const terms = { payment_days: null, credit_limit: null, usual_discount: 0 };
const contact = (id: string, name: string, status = 'active') =>
  ({ id, ...splitName(name), phone: null, email: null, companies: null, status, ...terms }) as ContactWithCompany;
const company = (id: string, name: string) => ({ id, name, phone: null, website: null, ...terms }) as Company;
const debt = (values: Partial<Debts['customers'][number]>) =>
  ({ contact_id: null, company_id: null, name: null, owed: 100, late: 0, invoices: 1, due_date: '2026-12-30', ...values });
const debts = (...customers: Debts['customers']): Debts => ({ owed: 0, late: 0, invoices: 0, late_invoices: 0, customers });

beforeEach(() => useLanguageStore.getState().setLanguage('fr'));

describe('names and search', () => {
  it('splits a name after the first word', () => {
    expect(splitName('  Aminata  Keïta Diallo ')).toEqual({ first_name: 'Aminata', last_name: 'Keïta Diallo' });
    expect(splitName('Awa')).toEqual({ first_name: 'Awa', last_name: '' });
  });

  it('ignores accents, word order and the spaces of phone numbers', () => {
    expect(matches('keita ami', ['Aminata Keïta'])).toBe(true);
    expect(matches('7000 0001', ['Aminata'], '+223 70 00 00 01')).toBe(true);
    expect(matches('+223 70', ['Aminata'], '+223 70 00 00 01')).toBe(true);
    expect(matches('moussa', ['Aminata Keïta'], '+223 70 00 00 01')).toBe(false);
  });
});

describe('terms', () => {
  it('says them as drawn', () => {
    expect(delayText(terms)).toBe('Comptant');
    expect(delayText({ ...terms, payment_days: 15 })).toBe('15\u00a0jours');
    expect(discountText(terms)).toBe('Aucune');
    expect(discountText({ ...terms, usual_discount: '5.00' as never })).toBe('5\u00a0%');
  });
});

describe('customerRows', () => {
  it('puts debts first in their own order, then the others, archived last', () => {
    const rows = customerRows(
      [contact('a', 'Abdou', 'archived'), contact('b', 'Binta'), contact('c', 'Coumba')],
      [company('x', 'Restaurant Badala'), company('y', 'Sans dette')],
      debts(debt({ company_id: 'x', owed: '500.00' as never }), debt({ contact_id: 'c' }), debt({ name: 'Ancien client' })),
    );
    expect(rows.map((row) => row.name)).toEqual(['Restaurant Badala', 'Coumba', 'Ancien client', 'Binta', 'Abdou']);
    expect(rows[0]).toMatchObject({ to: '/companies/x', owed: 500 });
    expect(rows[2]).toMatchObject({ to: '/documents?filter=unpaid', terms: null });
  });
});

describe('companies and debts', () => {
  const unpaid = [
    { id: '1', company_id: 'x', owed: '200' as never, due_date: '2026-12-30' },
    { id: '2', company_id: 'x', owed: 50, due_date: '2026-12-10' },
    { id: '3', company_id: 'z', owed: 10, due_date: '2026-12-01' },
    { id: '4', company_id: null, owed: 10, due_date: null },
  ];
  it('adds up each company and sorts the most urgent first', () => {
    const rows = companyRows([company('w', 'A'), company('x', 'B'), company('z', 'C')], unpaid);
    expect(rows.map((row) => [row.name, row.owed, row.dueDate])).toEqual([['C', 10, '2026-12-01'], ['B', 250, '2026-12-10'], ['A', 0, null]]);
  });
  it('leaves paid documents out of a debt', () => {
    expect(debtOf([...unpaid, { id: '5', owed: 0, due_date: '2026-01-01' }])).toMatchObject({ owed: 270, dueDate: '2026-12-01' });
  });
});

describe('purchases', () => {
  const item = (product_id: string | null, name: string, quantity: number, total: number) => ({ product_id, name, quantity, total });
  const doc = (type: string, status: string, total: number, created_at: string, ...document_items: object[]) =>
    ({ type, status, total, created_at, document_items }) as DocumentWithDetails;
  it('counts invoices only, without the cancelled ones, and keeps the latest price', () => {
    const { total, count, products } = purchases([
      doc('invoice', 'issued', 1800, '2026-12-20', item('r', 'Riz', 2, 1800)),
      doc('credit_note', 'issued', 999, '2026-12-19', item('r', 'Riz', 9, 999)),
      doc('invoice', 'cancelled', 999, '2026-12-18', item('r', 'Riz', 9, 999)),
      doc('quote', 'issued', 999, '2026-12-17', item('r', 'Riz', 9, 999)),
      doc('invoice', 'issued', 1500, '2026-12-01', item('r', 'Riz', 1, 1000), item(null, 'Livraison', 1, 500)),
    ]);
    expect({ total, count }).toEqual({ total: 3300, count: 2 });
    expect(products[0]).toMatchObject({ name: 'Riz', quantity: 3, lastPrice: 900, lastDate: '2026-12-20' });
    expect(products[1]).toMatchObject({ productId: null, name: 'Livraison', quantity: 1 });
  });
});

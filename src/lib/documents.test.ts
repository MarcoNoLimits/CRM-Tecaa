import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentItem, DocumentWithDetails, Org } from '../types/schema';
import { documentDetails, documentSums, documentText, lineDiscount, paperDate, reminderText, whatsappLink } from './documents';
import { useLanguageStore } from './i18n';

const org = { name: 'Quincaillerie du Fleuve', receipt_note: null } as Org;
const line = (values: Partial<DocumentItem> = {}) =>
  ({ name: 'Clé USB 64 Go', quantity: 2, unit_price: 14500, discount: 0, discount_value: 0, discount_unit: 'amount', total: 29000, ...values }) as DocumentItem;
const doc = (values: Partial<DocumentWithDetails> = {}) =>
  ({
    type: 'invoice', year: 2026, number: 42, status: 'issued', created_at: '2026-12-01T12:00:00Z', due_date: '2026-12-16', gross: 29000, total: 29000,
    tax_rate: 0, paid: 0, owed: 29000, deliver_to: null, vehicle: null, route: null, document_items: [line()], payments: [], ...values,
  }) as DocumentWithDetails;

beforeEach(() => useLanguageStore.setState({ language: 'fr' }));

describe('documentText', () => {
  it('writes a short message with discounts and what is left to pay', () => {
    const text = documentText(
      doc({
        total: 26000, paid: 6000, owed: 20000,
        document_items: [line({ discount: 1450, discount_value: 5, discount_unit: 'percent', total: 27550 })],
      }),
      org,
    );
    expect(text).toBe(`*Quincaillerie du Fleuve*
Facture FA 2026/0042
1er décembre 2026

2 × Clé USB 64 Go : 27 550 FCFA (remise 5 %)

Avant remise : 29 000 FCFA
Remises : −3 000 FCFA
*Total : 26 000 FCFA*
Payé : 6 000 FCFA
*Reste à payer : 20 000 FCFA*
À payer le 16 décembre 2026

Merci et à bientôt`);
  });

  it('says nothing about money on a delivery note', () => {
    const text = documentText(doc({ type: 'delivery_note', due_date: null, owed: 0, deliver_to: 'Marché de Médine' }), org);
    expect(text).toContain('Livrer à : Marché de Médine');
    expect(text).not.toMatch(/FCFA|Total/);
  });

  it('says until when a quote is valid, and no due date on a paid invoice', () => {
    expect(documentText(doc({ type: 'quote', owed: 0 }), org)).toContain('Valable jusqu’au 16 décembre 2026');
    expect(documentText(doc({ paid: 29000, owed: 0 }), org)).not.toContain('16 décembre');
  });

  it('shortens long lists', () => {
    const text = documentText(doc({ document_items: Array.from({ length: 80 }, () => line()) }), org);
    expect(text.match(/Clé USB 64 Go/g)).toHaveLength(29);
    expect(text).toContain('et 51 autres lignes');
  });
});

describe('reminderText', () => {
  it('has only plain spaces', () => {
    const text = reminderText('Awa', 12500, org);
    expect(text).toContain('Il vous reste 12 500 FCFA à payer chez Quincaillerie du Fleuve.');
    expect(text).not.toMatch(/[\u00a0\u202f]/);
  });
});

describe('what documents say', () => {
  it('adds up payments by method', () => {
    const payment = (method: string, amount: number | string) => ({ method, amount }) as never;
    const sums = documentSums(doc({ payments: [payment('cash', '1000'), payment('wave', 500), payment('cash', 2000)] }));
    expect(sums?.paid.map((row) => row.value.replace(/\s/g, ' '))).toEqual(['3 000 FCFA', '500 FCFA']);
  });

  it('names the date for what it is', () => {
    expect(documentDetails(doc())[0].label).toBe('À payer le');
    expect(documentDetails(doc({ type: 'proforma' }))[0].label).toBe('Valable jusqu’au');
  });

  it('shows a discount as it was typed', () => {
    expect(lineDiscount(line())).toBe('');
    expect(lineDiscount(line({ discount: 1000, discount_value: 1000 }))).toBe('1\u00a0000\u00a0FCFA');
  });

  it('writes dates in full', () => {
    expect(paperDate('2027-01-01')).toBe('1er janvier 2027');
  });
});

describe('whatsappLink', () => {
  it('uses international numbers only', () => {
    expect(whatsappLink('+223 70 00 00 01', 'a b')).toBe('https://wa.me/22370000001?text=a%20b');
    expect(whatsappLink('70 00 00 01', 'a')).toBe('https://wa.me/22370000001?text=a');
    expect(whatsappLink('0700', 'a')).toBe('https://wa.me/?text=a');
  });
});

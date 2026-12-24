import { describe, expect, it } from 'vitest';
import { fr } from '../../lib/locales/fr';
import type { DocumentType, DocumentWithDetails, ShopDocument } from '../../types/schema';
import { canInvoice, documentHistory, madeFromNotes, kindName, readFilter, signedNumber } from './document-view';

const AT = '2026-12-01T10:00:00Z';
const LATER = '2026-12-05T10:00:00Z';

const doc = (type: DocumentType, values: Partial<DocumentWithDetails> = {}): DocumentWithDetails =>
  ({
    id: type, type, year: 2026, number: 7, status: 'issued', owed: 0, paid: 0, total: 6500, source_id: null, invoice_id: null,
    created_at: AT, document_items: [], payments: [], reminders: [], ...values,
  }) as DocumentWithDetails;
const payment = (created_at: string) => ({ id: `pay-${created_at}`, document_id: 'invoice', method: 'cash' as const, amount: 6500, created_at });
const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const texts = (main: DocumentWithDetails, linked: ShopDocument[] = []) => documentHistory(main, linked).map((event) => plain(event.text));

describe('document list', () => {
  it('ignores a filter it does not know', () => {
    expect(readFilter('unpaid')).toBe('unpaid');
    expect(readFilter('nonsense')).toBe('all');
    expect(readFilter(null)).toBe('all');
  });

  it('shows credit notes as money going out, also when amounts arrive as text', () => {
    expect(plain(signedNumber(doc('credit_note')))).toBe('−6 500');
    expect(plain(signedNumber(doc('invoice', { total: '6500.00' as unknown as number })))).toBe('6 500');
  });

  it('tells a sale paid on the spot from an invoice paid later', () => {
    expect(kindName(doc('invoice', { payments: [payment(AT)] }))).toBe('Payée comptant');
    expect(kindName(doc('invoice', { payments: [payment(LATER)] }))).toBe('Facture');
    expect(kindName(doc('invoice', { payments: [payment(AT)], owed: 100 }))).toBe('Facture');
  });

  it('names the invoice a credit note cancels', () => {
    expect(plain(kindName(doc('credit_note'), doc('invoice')))).toBe('Avoir sur FA 2026/0007');
    expect(kindName(doc('credit_note'))).toBe('Avoir');
  });

  it('offers an invoice only for what is not charged yet', () => {
    for (const type of ['quote', 'proforma', 'order', 'delivery_note', 'transport_note'] as const) {
      expect(canInvoice(doc(type))).toBe(true);
      expect(canInvoice(doc(type, { status: 'invoiced' }))).toBe(false);
    }
    expect(canInvoice(doc('invoice'))).toBe(false);
    expect(canInvoice(doc('credit_note'))).toBe(false);
  });
});

describe('history', () => {
  it('is in order, with the quote it came from and the credit note that cancelled it', () => {
    const invoice = doc('invoice', {
      source_id: 'quote',
      document_items: [{ product_id: 'p' }] as DocumentWithDetails['document_items'],
      payments: [payment(LATER)],
      reminders: [{ id: 'r', document_id: 'invoice', created_at: '2026-12-03T10:00:00Z' }],
    });
    // Making an invoice from a quote links them both ways: it must appear once.
    const quote = doc('quote', { invoice_id: 'invoice', status: 'invoiced' });
    const credit = doc('credit_note', { source_id: 'invoice', created_at: '2026-12-06T10:00:00Z' });
    expect(texts(invoice, [quote, credit])).toEqual([
      'Créée à partir du devis DV 2026/0007',
      'Marchandise sortie du stock',
      'Relance envoyée sur WhatsApp',
      '', // The payment, written by its own component.
      'Avoir AV 2026/0007 créé',
    ]);
  });

  it('lists the delivery notes of a grouped invoice, and the invoice on each note', () => {
    const invoice = doc('invoice');
    const note = doc('delivery_note', { invoice_id: 'invoice', status: 'invoiced' });
    expect(texts(invoice, [note])).toEqual(['Créée', 'Document facturé : Bon de livraison BL 2026/0007']);
    expect(texts(note, [invoice])).toEqual(['Créé', 'Facturé avec : Facture FA 2026/0007']);
  });

  it('has a French text for every kind of source', () => {
    for (const type of ['quote', 'proforma', 'order', 'invoice', 'delivery_note', 'transport_note', 'credit_note'] as const) {
      expect(texts(doc('invoice', { id: 'x', source_id: type }), [doc(type)])[0]).toMatch(/^Créée à partir d/);
    }
    expect(fr['Paid on the spot']).toBe('Payée comptant');
  });
});

describe('madeFromNotes', () => {
  const other = (values: object) => ({ id: 'other', type: 'delivery_note' as const, source_id: null, invoice_id: null, ...values });
  it('is true for one note, and for several grouped on the invoice', () => {
    expect(madeFromNotes({ id: 'inv', source_id: 'note' }, [other({ id: 'note' })])).toBe(true);
    expect(madeFromNotes({ id: 'inv', source_id: 'note' }, [other({ id: 'note', type: 'transport_note' })])).toBe(true);
    expect(madeFromNotes({ id: 'inv', source_id: null }, [other({ invoice_id: 'inv' })])).toBe(true);
  });
  it('is false when the notes came after, or for part of the order', () => {
    expect(madeFromNotes({ id: 'inv', source_id: null }, [])).toBe(false);
    expect(madeFromNotes({ id: 'inv', source_id: null }, [other({ source_id: 'inv', invoice_id: 'inv' })])).toBe(false);
    expect(madeFromNotes({ id: 'inv', source_id: 'order' }, [other({ id: 'order', type: 'order' }), other({ source_id: 'order', invoice_id: 'inv' })])).toBe(false);
  });
});

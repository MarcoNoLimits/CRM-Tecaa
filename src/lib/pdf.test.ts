import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentItem, DocumentWithDetails, Org } from '../types/schema';
import { useLanguageStore } from './i18n';
import { documentPdf, pdfText } from './pdf';

const org: Org = {
  id: 'o', name: 'Quincaillerie du Fleuve', currency: 'XOF', phone: '+223 70 00 00 00', address: 'Hamdallaye, Bamako',
  tax_id: null, tax_rate: 18, receipt_note: 'Merci et à bientôt',
};
const item = (values: Partial<DocumentItem> = {}): DocumentItem => ({
  id: 'i', document_id: 'd', position: 1, product_id: null, name: 'Clé USB 64 Go', reference: 'CLE-001', list_price: 14500, quantity: 2,
  unit_price: 14500, discount_value: 0, discount_unit: 'amount', discount: 0, total: 29000, unit_cost: 0, serials: null, ...values,
});
const doc = (values: Partial<DocumentWithDetails> = {}): DocumentWithDetails => ({
  id: 'd', type: 'invoice', year: 2026, number: 42, source_id: null, deal_id: null, contact_id: null, company_id: null,
  customer_name: 'Aminata Keïta', due_date: '2026-12-16', notes: null, gross: 29000, discount: 0, discount_value: 0, discount_unit: 'amount',
  tax_rate: 18, total: 29000, paid: 0, owed: 29000, deliver_to: null, vehicle: null, route: null, status: 'issued', invoice_id: null,
  created_at: '2026-12-01T12:00:00Z', contacts: null, companies: null, document_items: [item()], payments: [], reminders: [], ...values,
});

/** What each page says, read back from the file. */
async function pagesOf(file: File): Promise<string[]> {
  const bytes = await new Promise<ArrayBuffer>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(file);
  });
  const source = new TextDecoder('windows-1252').decode(new Uint8Array(bytes));
  return [...source.matchAll(/stream\r?\n([\s\S]*?)endstream/g)]
    .map(([, page]) => [...page.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(([, text]) => text.replace(/\\(.)/g, '$1')).join('\n'))
    .filter(Boolean);
}
const textOf = async (...args: Parameters<typeof documentPdf>) => (await pagesOf(await documentPdf(...args))).join('\n');

beforeEach(() => useLanguageStore.setState({ language: 'fr' }));

describe('pdfText', () => {
  it('keeps what the built-in fonts can draw', () => {
    expect(pdfText('Œufs d’été × 2 – 5 € « ça »…')).toBe('Œufs d’été × 2 – 5 € « ça »…');
  });

  it('replaces what they cannot', () => {
    expect(pdfText('14\u202f500\u00a0FCFA')).toBe('14 500 FCFA');
    expect(pdfText('Fɔlɔ Ŋɛɲɛ')).toBe('Folo Ngenye');
    expect(pdfText('Clé 🍵 50 °C\u200b')).toBe('Clé  50 °C');
    expect(pdfText('Škoda ą ﬁ 茶')).toBe('Škoda a fi ?');
  });
});

describe('documentPdf', () => {
  it('writes an invoice with its discounts, tax and payments', async () => {
    const file = await documentPdf(
      doc({
        total: 26000, paid: 6000, owed: 20000, discount: 1550,
        document_items: [item({ discount_value: 5, discount_unit: 'percent', discount: 1450, total: 27550, serials: ['A1', 'B2'] })],
        payments: [
          { id: 'p', document_id: 'd', method: 'cash', amount: 2000, created_at: '' },
          { id: 'q', document_id: 'd', method: 'cash', amount: 4000, created_at: '' },
        ],
      }),
      org,
    );
    expect(file.name).toBe('Facture-FA-2026-0042.pdf');
    const text = (await pagesOf(file)).join('\n');
    for (const part of ['1er décembre 2026', '16 décembre 2026', 'CLE-001', 'Numéros de série : A1, B2', '5 %', '27 550', 'Avant remise', '29 000 FCFA', '-3 000 FCFA', 'dont TVA (18 %)', '3 966 FCFA', 'Payé : Espèces', '6 000 FCFA', 'Reste à payer', '20 000 FCFA', 'Merci et à bientôt'])
      expect(text).toContain(part);
  });

  it('leaves out the tax at 0 % and the discounts when there are none', async () => {
    const text = await textOf(doc({ tax_rate: 0 }), org);
    expect(text).not.toMatch(/TVA|Remise|Avant/);
  });

  it('accepts amounts that arrive as text', async () => {
    const text = await textOf(doc({ gross: '29000.00', total: '9000.00', owed: '9000.00' } as object), org);
    expect(text).toContain('-20 000 FCFA');
  });

  it.each(['delivery_note', 'transport_note'] as const)('writes a %s without prices', async (type) => {
    const text = await textOf(doc({ type, due_date: null, owed: 0, deliver_to: 'Marché de Médine', vehicle: 'AB 123', route: 'Bamako, Ségou' }), org);
    for (const part of ['Marché de Médine', 'AB 123', 'Bamako, Ségou', 'Reçu par']) expect(text).toContain(part);
    expect(text).not.toMatch(/FCFA|Total|TVA|29 000|14 500/);
  });

  it('writes the note for the customer', async () => {
    expect(await textOf(doc({ notes: 'Livraison samedi matin' }), org)).toContain('Livraison samedi matin');
  });

  it('names the invoice a credit note cancels', async () => {
    const credit = doc({ type: 'credit_note', number: 3, due_date: null, owed: 0, notes: 'Erreur de client' });
    expect(await textOf(credit, org, doc())).toMatch(/Annule\nFacture FA 2026\/0042[\s\S]*Motif : Erreur de client/);
    expect(await textOf(credit, org)).not.toContain('Annule');
  });

  it('repeats the table header and numbers the pages', async () => {
    const items = Array.from({ length: 60 }, (_, i) => item({ id: String(i), name: `Produit numéro ${i + 1}` }));
    const pages = await pagesOf(await documentPdf(doc({ document_items: items }), org));
    expect(pages.length).toBeGreaterThan(2);
    pages.forEach((page, i) => expect(page).toContain(`${i + 1} / ${pages.length}`));
    expect(pages.slice(0, 2).every((page) => page.includes('Prix unitaire'))).toBe(true);
    expect(pages.join('\n').match(/Produit numéro \d+/g)).toHaveLength(60);
  });
});

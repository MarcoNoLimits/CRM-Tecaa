import { beforeEach, describe, expect, it } from 'vitest';
import { documentText, taxBreakdown } from '../documents';
import type { DocumentWithDetails, Org, Product } from '../../types/schema';
import { demoClient } from './client';

const client = demoClient as any;
const rpc = async (name: string, args: object) => {
  const { data, error } = await client.rpc(name, args);
  if (error) throw error;
  return data;
};
const documentById = async (id: string): Promise<DocumentWithDetails> =>
  (await client.from('documents').select('*').eq('id', id).single()).data;
const firstProduct = async (): Promise<Product> => (await client.from('products').select('*').eq('has_serials', false).order('name').limit(1)).data[0];
const contactId = async () => (await client.from('contacts').select('*').limit(1)).data[0].id;

describe('documents in the demo', () => {
  beforeEach(() => sessionStorage.clear());

  it('takes a quote to a paid invoice, then cancels it', async () => {
    const product = await firstProduct();
    const contact = await contactId();
    const items = [{ product_id: product.id, name: product.name, quantity: 2, unit_price: product.price }];

    const quote = await rpc('create_document', { p_type: 'quote', p_items: items, p_contact: contact });
    expect((await firstProduct()).stock).toBe(product.stock);
    expect((await documentById(quote)).owed).toBe(0);

    const invoice = await rpc('create_document', { p_type: 'invoice', p_items: items, p_contact: contact, p_source: quote });
    expect((await firstProduct()).stock).toBe(product.stock - 2);
    expect((await documentById(quote)).status).toBe('invoiced');
    await expect(
      rpc('create_document', { p_type: 'invoice', p_items: items, p_contact: contact, p_source: quote }),
    ).rejects.toThrow('already invoiced');

    const total = 2 * product.price;
    await expect(rpc('add_payment', { p_document: invoice, p_method: 'cash', p_amount: total + 1 })).rejects.toThrow();
    await rpc('add_payment', { p_document: invoice, p_method: 'wave', p_amount: total });
    expect(await documentById(invoice)).toMatchObject({ owed: 0, paid: total });

    const credit = await rpc('cancel_invoice', { p_document: invoice, p_reason: 'Returned' });
    expect(await documentById(credit)).toMatchObject({ type: 'credit_note', total, source_id: invoice });
    expect((await documentById(invoice)).status).toBe('cancelled');
    expect((await firstProduct()).stock).toBe(product.stock);
  });

  it('refuses an unpaid invoice without a customer', async () => {
    const items = [{ product_id: null, name: 'Service', quantity: 1, unit_price: 100 }];
    await expect(rpc('create_document', { p_type: 'invoice', p_items: items })).rejects.toThrow('Choose a customer');
  });

  it('writes the message sent on WhatsApp', async () => {
    const id = await rpc('create_document', {
      p_type: 'invoice',
      p_items: [{ product_id: null, name: 'Service', quantity: 3, unit_price: 1000 }],
      p_contact: await contactId(),
      p_paid: 1000,
      p_method: 'cash',
    });
    const text = documentText(await documentById(id), { name: 'My shop' } as Org);
    expect(text).toContain('*My shop*');
    expect(text).toContain('3 x Service');
    expect(text).toMatch(/Reste à payer.*2.000/);
  });

  it('takes the tax out of a price that includes it', () => {
    expect(taxBreakdown(1180, 18)).toEqual({ base: 1000, tax: 180 });
    expect(taxBreakdown(500, 0)).toEqual({ base: 500, tax: 0 });
  });
});

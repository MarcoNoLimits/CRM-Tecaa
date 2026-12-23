import { beforeEach, describe, expect, it } from 'vitest';
import { demoClient } from './client';
import { createDemoData } from './data';

type AnyRow = Record<string, any>;

describe('demo data', () => {
  it('is large, stable and internally consistent', () => {
    const now = Date.UTC(2026, 11, 24);
    const data = createDemoData(now);
    expect(data).toEqual(createDemoData(now));
    expect(data.contacts.length).toBeGreaterThanOrEqual(200);
    expect(data.deals.length).toBeGreaterThanOrEqual(100);
    expect(new Set(data.contacts.map((c) => c.email)).size).toBe(data.contacts.length);
    const ids = new Set(data.contacts.map((c) => c.id));
    for (const deal of data.deals) expect(ids.has(deal.contact_id as string)).toBe(true);
    for (const contact of data.contacts) expect(Date.parse(contact.created_at)).toBeLessThan(now);
  });
});

describe('demo client', () => {
  beforeEach(() => sessionStorage.clear());

  it('joins, searches and sorts like the real API', async () => {
    const { data } = await demoClient.from('contacts').select('*').or('first_name.ilike.%amin%,email.ilike.%amin%');
    const found = data as AnyRow[];
    expect(found.length).toBeGreaterThan(0);
    expect(found[0].companies.name).toBeTruthy();
    const stages = (await demoClient.from('pipeline_stages').select('*').order('position')).data as AnyRow[];
    expect(stages.map((s) => s.position)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('creates, updates and deletes, keeping links correct', async () => {
    const company = (await demoClient.from('companies').insert({ name: 'New Co' }).select().single()).data as AnyRow;
    const contact = (
      await demoClient.from('contacts').insert({ first_name: 'A', last_name: 'B', company_id: company.id }).single()
    ).data as AnyRow;
    expect(contact.status).toBe('active');
    expect(contact.companies.name).toBe('New Co');
    await demoClient.from('companies').delete().eq('id', company.id);
    const after = (await demoClient.from('contacts').select('*').eq('id', contact.id).single()).data as AnyRow;
    expect(after.company_id).toBeNull();
    expect((await demoClient.from('companies').select('*').eq('id', company.id).single()).error).toBeTruthy();
  });
});

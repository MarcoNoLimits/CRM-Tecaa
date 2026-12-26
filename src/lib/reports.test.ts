import { describe, expect, it } from 'vitest';
import { cashDifference, expectedCash, periodRange, reportFile } from './reports';

describe('periodRange', () => {
  it('goes from the start of the period to today', () => {
    const thursday = new Date(2026, 11, 24, 15);
    expect(periodRange('day', thursday)).toEqual({ from: '2026-12-24', to: '2026-12-24' });
    expect(periodRange('week', thursday)).toEqual({ from: '2026-12-21', to: '2026-12-24' });
    expect(periodRange('month', thursday)).toEqual({ from: '2026-12-01', to: '2026-12-24' });
  });

  it('starts weeks on Monday, across months and years', () => {
    expect(periodRange('week', new Date(2026, 11, 27)).from).toBe('2026-12-21');
    expect(periodRange('week', new Date(2026, 11, 28)).from).toBe('2026-12-28');
    expect(periodRange('week', new Date(2027, 0, 1)).from).toBe('2026-12-28');
  });
});

describe('the cash count', () => {
  it('says what is missing, too much or right', () => {
    expect(cashDifference(-500)).toEqual({ tone: 'warning', text: 'Il manque 500\u00a0FCFA' });
    expect(cashDifference(1500)).toEqual({ tone: 'warning', text: '1\u00a0500\u00a0FCFA en trop' });
    expect(cashDifference(0)).toEqual({ tone: 'success', text: 'La caisse est juste' });
  });

  it('adds up without rounding noise', () => {
    expect(expectedCash(20000, 96400, 10000)).toBe(106400);
    expect(expectedCash(0.1, 0.2, 0)).toBe(0.3);
  });
});

it('exports the whole report', async () => {
  const file = reportFile(
    {
      sold: 87000,
      sales: 6,
      profit: -400,
      products: [{ product_id: 'p1', name: '=Clé; 64 Go', reference: 'CLE-001', quantity: 1.5, total: 87000, profit: -400 }],
      methods: [{ method: 'cash', total: 50000 }, { method: 'credit', total: 37000 }],
    },
    '2026-12-21',
    '2026-12-24',
    'Koné',
  );
  expect(file.name).toBe('Rapport-2026-12-21-2026-12-24.csv');
  const text = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(file);
  });
  expect(text).toContain('Bénéfice (FCFA);-400\r\n');
  expect(text).toContain(`"'=Clé; 64 Go";CLE-001;1,5;87000;-400\r\n`);
  expect(text).toContain('Espèces;50000\r\nÀ crédit;37000\r\n');
});

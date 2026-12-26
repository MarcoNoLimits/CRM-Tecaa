import { describe, expect, it, vi } from 'vitest';
import type { Debts, ShopReport, ShopSummary } from '../../types/schema';
import { fr } from '../locales/fr';
import { demo } from '../locales/fr/demo';
import { createDemoData } from './data';
import { localDay, runShopFunction } from './shop';

const translated = vi.hoisted(() => new Set<string>());
vi.mock('../i18n', async (original) => {
  const i18n = await original<typeof import('../i18n')>();
  const t = (...args: Parameters<typeof i18n.t>) => {
    translated.add(args[0]);
    return i18n.t(...args);
  };
  return { ...i18n, t };
});

// Whatever the time of day, the sample shop has something to show on every screen.
const at = (hour: number) => {
  const date = new Date(2026, 11, 24, hour, 5);
  return { date, data: createDemoData(date.getTime()) };
};

describe('the sample shop', () => {
  for (const hour of [1, 11, 21]) {
    it(`adds up at ${hour}:05`, () => {
      const { date, data } = at(hour);
      const clock = { now: date, id: () => 'x' };
      const ask = <T>(name: string, args: object) => runShopFunction(data, name, args, clock) as T;

      expect(data.documents.every((doc) => new Date(doc.created_at) <= date)).toBe(true);
      // Each stock change starts from what the one before it left.
      const left = new Map<string, number>();
      for (const move of [...data.stock_movements].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
        expect(move.stock_after).toBe((left.get(move.product_id) ?? 0) + move.change);
        left.set(move.product_id, move.stock_after ?? 0);
      }
      for (const note of data.documents.filter((doc) => doc.type === 'credit_note')) {
        const invoice = data.documents.find((doc) => doc.id === note.source_id);
        expect(note.created_at > (invoice?.created_at ?? '9')).toBe(true);
      }
      expect(data.products.filter((p) => p.stock < 0)).toEqual([]);
      for (const product of data.products) {
        const moved = data.stock_movements.filter((m) => m.product_id === product.id).reduce((sum, m) => sum + m.change, 0);
        expect(moved, product.name).toBeCloseTo(product.stock);
      }

      const today = ask<ShopSummary>('shop_summary', { p_days: 7 });
      expect(today.days.every((day) => day.sales > 0)).toBe(true);
      expect(today.low_stock).toBe(4);
      expect(data.products.filter((p) => p.stock === 0)).toHaveLength(1);

      const debts = ask<Debts>('debts', { p_today: localDay(date) });
      expect(debts.late).toBeGreaterThan(0);
      expect(debts.owed).toBeGreaterThan(debts.late);

      const report = ask<ShopReport>('shop_report', { p_from: '2026-12-01', p_to: '2026-12-24' });
      expect(report.profit).toBeGreaterThan(0);
      expect(report.methods.reduce((sum, method) => sum + method.total, 0)).toBe(report.sold);

      const types = new Set(data.documents.map((doc) => doc.type));
      expect(types.size).toBe(7);
      expect(data.day_closings).toHaveLength(30);
      expect(data.reminders.length).toBeGreaterThan(0);
      // Every machine in the shop has its number, and many were sold with theirs.
      for (const product of data.products.filter((p) => p.has_serials)) {
        expect(data.serials.filter((s) => s.product_id === product.id && !s.document_id), product.name).toHaveLength(product.stock);
      }
      expect(data.serials.filter((s) => s.document_id).length).toBeGreaterThan(30);
      expect(data.contacts.length).toBeGreaterThanOrEqual(200);
    });
  }

  it('has every text in French, and no text that nothing uses', () => {
    translated.clear();
    at(11);
    expect([...translated].filter((text) => !(text in fr))).toEqual([]);
    expect(Object.keys(demo).filter((text) => !translated.has(text))).toEqual([]);
  });
});

it('shows nothing that has not happened yet, even at night', () => {
  const now = new Date(2026, 11, 25, 1, 30).getTime();
  const { activities } = createDemoData(now);
  expect(activities.filter((a) => a.completed_at && Date.parse(a.completed_at) > now)).toEqual([]);
});

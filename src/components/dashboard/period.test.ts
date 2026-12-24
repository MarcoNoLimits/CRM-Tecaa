import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayBars, daysIn, rangeText, weekBars } from './period';

const nbsp = (text: string) => text.replace(/_/g, '\u00a0');
const days = (month: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    day: `${month}-${String(from + i).padStart(2, '0')}`,
    total: 1000,
    sales: 1,
    profit: 0,
  }));

describe('the bars of Today', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 24, 10) }));
  afterEach(() => void vi.useRealTimers());

  it('names the last seven days', () => {
    const bars = dayBars(days('2026-12', 18, 24));
    expect(bars.map((bar) => bar.label)).toEqual(['Ven.', 'Sam.', 'Dim.', 'Lun.', 'Mar.', 'Mer.', 'Auj.']);
    expect(bars[0].detail).toBe(nbsp('Vendredi 18 décembre_: 1_000_FCFA, 1_vente'));
    expect(bars[5].detail).toBe(nbsp('Hier_: 1_000_FCFA, 1_vente'));
    expect(bars[6].detail).toBe(nbsp('Aujourd’hui, jusqu’ici_: 1_000_FCFA, 1_vente'));
  });

  it('adds up the month by week, from Monday to Sunday', () => {
    const bars = weekBars(days('2026-12', 1, 24));
    expect(bars.map((bar) => [bar.label, bar.value])).toEqual([
      ['1er au 6', 6000],
      ['7 au 13', 7000],
      ['14 au 20', 7000],
      ['21 au 24', 4000],
    ]);
    expect(bars[0].detail).toBe(nbsp('Du 1er au 6 décembre_: 6_000_FCFA, 6_ventes'));
    expect(bars[3].detail).toBe(nbsp('Du 21 décembre à aujourd’hui_: 4_000_FCFA, 4_ventes'));
  });

  it('handles weeks of a single day', () => {
    // 1 November 2026 is a Sunday.
    const bars = weekBars(days('2026-11', 1, 2));
    expect(bars.map((bar) => bar.label)).toEqual(['1er', '2']);
    expect(bars[0].detail).toContain('Dimanche 1er novembre');
    expect(bars[1].detail).toContain('Aujourd’hui, jusqu’ici');
  });

  it('writes the dates of a period', () => {
    expect(rangeText('2026-12-18', '2026-12-24')).toBe('Du 18 au 24 décembre');
    expect(rangeText('2026-11-28', '2026-12-04')).toBe('Du 28 novembre au 4 décembre');
    expect(daysIn('month')).toBe(24);
    expect(daysIn('week')).toBe(7);
  });
});

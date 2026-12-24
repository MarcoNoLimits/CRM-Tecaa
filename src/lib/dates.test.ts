import { describe, expect, it, vi } from 'vitest';
import { documentStatus } from '../components/shop/status';
import { longDate, relativeDay, shortDate } from './dates';

describe('dates in French', () => {
  it('reads a day as local and writes it short', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 10) });
    expect(shortDate('2026-12-01')).toBe('1er\u00a0déc.');
    expect(shortDate('2025-12-24')).toBe('24\u00a0déc.\u00a02025');
    expect(longDate()).toBe('Jeudi 24 décembre');
    expect(relativeDay('2026-12-23')).toBe('Hier');
    const invoice = { type: 'invoice', status: 'issued', owed: 500 } as const;
    expect(documentStatus({ ...invoice, due_date: '2026-12-16' }).text).toBe('8\u00a0jours de retard');
    expect(documentStatus({ ...invoice, due_date: '2026-12-25' }).text).toBe('À payer demain');
    expect(documentStatus({ ...invoice, owed: 0, due_date: null }).tone).toBe('green');
    vi.useRealTimers();
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { cleanNumber } from '../components/ui/amount-unit-input';
import { unknownSerial } from '../components/shop/unknown-serial';
import { documentSums } from './documents';
import { amount, money, setCurrency } from './format';
import { roundMoney } from './pricing';

afterEach(() => setCurrency('XOF'));

describe('amounts', () => {
  it('always show the cents of euros, and those of a franc price only when it has some', () => {
    expect([money(12500), amount(12500), amount(333.5)]).toEqual(['12\u00a0500\u00a0FCFA', '12\u00a0500', '333,5']);
    setCurrency('EUR');
    expect([money(12.5), amount(3), money(-0.1)]).toEqual(['12,50\u00a0€', '3,00', '\u22120,10\u00a0€']);
  });

  it('round halves away from zero, as the database does', () => {
    expect([roundMoney(2.5), roundMoney(-2.5), roundMoney(-1.005, 'EUR'), roundMoney(-0.2)]).toEqual([3, -3, -1.01, 0]);
    expect(roundMoney(Number.NaN)).toBeNaN();
  });

  it('are below zero on a credit note', () => {
    const sums = documentSums({ type: 'credit_note', gross: 1200, total: 1180, tax_rate: 18, owed: 0, payments: [] });
    expect([sums?.total, sums?.tax?.value, ...(sums?.before ?? []).map(({ value }) => value)]).toEqual([
      '\u22121\u00a0180\u00a0FCFA',
      '\u2212180\u00a0FCFA',
      '\u22121\u00a0200\u00a0FCFA',
      '20\u00a0FCFA',
    ]);
  });
});

describe('typing', () => {
  it('leaves out decimals the currency does not have, without making the number bigger', () => {
    expect([cleanNumber('12 500,5', 0), cleanNumber('12,345', 2), cleanNumber('1,2345')]).toEqual(['12500.', '12.34', '1.234']);
  });

  it('warns about an unknown serial number only while registered ones are free', () => {
    expect([unknownSerial('X', ['X'], ['A']), unknownSerial('A', ['A'], ['A']), unknownSerial('X', ['A', 'X'], ['A']), unknownSerial('', [], ['A'])]).toEqual([
      true, false, false, false,
    ]);
  });
});

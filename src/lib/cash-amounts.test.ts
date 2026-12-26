import { describe, expect, it } from 'vitest';
import { cashAmounts } from './cash-amounts';

describe('cashAmounts', () => {
  it.each([
    [259000, [260000]],
    [7250, [7500, 8000, 10000]],
    [1500, [2000, 5000, 10000]],
    [16000, [20000]],
    [100, [500, 1000, 2000, 5000]],
  ])('offers the notes a customer would give for %i francs', (total, amounts) => {
    expect(cashAmounts(total)).toEqual(amounts);
  });

  it('leaves out an amount with a note too many', () => {
    expect(cashAmounts(17000)).toEqual([20000]);
  });

  it('offers nothing when the exact amount is made of the largest notes, or there is nothing to pay', () => {
    expect(cashAmounts(20000)).toEqual([]);
    expect(cashAmounts(0)).toEqual([]);
  });

  it('knows the notes of other currencies, and offers nothing for one it does not know', () => {
    expect(cashAmounts(12.3, 'EUR')).toEqual([15, 20, 50, 100]);
    expect(cashAmounts(12.3, 'GBP')).toEqual([]);
  });
});

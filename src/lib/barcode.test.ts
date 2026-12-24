import { describe, expect, it } from 'vitest';
import { newReadings } from './barcode';

describe('newReadings', () => {
  it('counts a barcode held in front of the camera once', () => {
    const isNew = newReadings(1500);
    expect(isNew('A', 0)).toBe(true);
    expect([500, 1000, 1500, 2000, 2500].map((now) => isNew('A', now))).toEqual([false, false, false, false, false]);
  });

  it('counts it again after it was out of sight, and another code at once', () => {
    const isNew = newReadings(1500);
    isNew('A', 0);
    expect(isNew('A', 1500)).toBe(true);
    expect(isNew('B', 1600)).toBe(true);
    expect(isNew('A', 1700)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { firstThatFits, fitWithin } from './product-photo';

describe('product photo', () => {
  it('keeps the shape, and never enlarges', () => {
    expect(fitWithin(4000, 3000, 640)).toEqual({ width: 640, height: 480 });
    expect(fitWithin(100, 50, 640)).toEqual({ width: 100, height: 50 });
  });

  it('takes the first version under 100 000 characters', () => {
    const encode = (side: number) => `data:image/jpeg;base64,${'A'.repeat(side * 250)}`;
    expect(firstThatFits(encode)).toHaveLength(360 * 250 + 23);
  });

  it('says so when nothing fits', () => {
    expect(() => firstThatFits(() => 'data:,')).toThrow("This picture can't be used");
  });
});

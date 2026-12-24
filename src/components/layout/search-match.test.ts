import { describe, expect, it } from 'vitest';
import { matches } from './search-match';

describe('matches', () => {
  it('ignores accents and capitals, and takes the words in any order', () => {
    expect(matches('keita aminata', 'Aminata', 'Keïta')).toBe(true);
    expect(matches('THÉ', 'the vert')).toBe(true);
    expect(matches('aminata diarra', 'Aminata Keïta')).toBe(false);
  });

  it('looks at the beginning of words, so rice does not bring up Horizon', () => {
    expect(matches('riz', 'Banque Horizon')).toBe(false);
    expect(matches('riz-001', 'Riz 25 kg', 'RIZ-001')).toBe(true);
    expect(matches(' / ', 'Riz 25 kg')).toBe(false);
  });

  it('finds a phone number typed without its spaces', () => {
    expect(matches('76451200', 'Aminata Keïta', '+223 76 45 12 00')).toBe(true);
    expect(matches('76 45', null, '+223 76 45 12 00')).toBe(true);
  });

  it('does not join the digits of a name when few are typed', () => {
    expect(matches('255', 'Riz 25 5 kg')).toBe(false);
  });
});

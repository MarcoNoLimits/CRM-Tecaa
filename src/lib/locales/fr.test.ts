import { describe, expect, it } from 'vitest';
import { fr } from './fr';

const sources = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('French texts', () => {
  it('covers every text passed to t()', () => {
    const missing = new Set<string>();
    for (const [path, source] of Object.entries(sources)) {
      if (path.includes('.test.')) continue;
      for (const match of source.matchAll(/\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) {
        const text = (match[1] ?? match[2]).replace(/\\(['"])/g, '$1');
        if (!(text in fr)) missing.add(text);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('keeps the placeholders of the English text', () => {
    const names = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
    for (const [english, french] of Object.entries(fr)) expect(names(french), english).toEqual(names(english));
  });
});

import { describe, expect, it } from 'vitest';
import { areas, fr } from './fr';
import { errors } from './fr/errors';

const sources = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const migrations = import.meta.glob('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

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

  it('covers every refusal of the SQL functions', () => {
    const refusals = Object.values(migrations).flatMap((sql) => [...sql.matchAll(/RAISE EXCEPTION '((?:[^']|'')*)'/g)].map((match) => match[1].replace(/''/g, "'")));
    expect(refusals.length).toBeGreaterThan(20);
    expect([...new Set(refusals)].filter((text) => !(text in errors))).toEqual([]);
  });

  it('covers every refusal of the demo and the app', () => {
    // Anything that is not in errors.ts is shown as "Nothing was saved. Check your connection".
    const refusals = Object.entries(sources)
      .filter(([path]) => /\/(hooks|components|demo)\//.test(path) && !path.includes('.test.'))
      .flatMap(([, source]) => [...source.matchAll(/throw [^;]*?new Error\((?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\)/g)].map((match) => match[1] ?? match[2]));
    expect(refusals.length).toBeGreaterThan(20);
    expect([...new Set(refusals)].filter((text) => !(text in errors))).toEqual([]);
  });

  it('translates a text the same way in every area', () => {
    const seen = new Map<string, string>();
    for (const texts of Object.values(areas)) {
      for (const [english, french] of Object.entries(texts)) {
        expect(french, english).toBe(seen.get(english) ?? french);
        seen.set(english, french);
      }
    }
  });

  it('is typeset in French', () => {
    // ’ and never ', and a space that does not break before : ; ? ! % and »
    const wrong = Object.values(fr).filter((text) => /'| [:;?!%»]|« /.test(text));
    expect(wrong).toEqual([]);
  });

  it('never lets a line break separate a count from its word', () => {
    expect(Object.values(fr).filter((text) => /\{(count|shown|before|size)\} [a-zà-ÿ]/i.test(text))).toEqual([]);
  });

  it('keeps the placeholders of the English text', () => {
    const names = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
    for (const [english, french] of Object.entries(fr)) expect(names(french), english).toEqual(names(english));
  });
});

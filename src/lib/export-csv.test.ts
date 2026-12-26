import { describe, expect, it } from 'vitest';
import { toCsv } from './export-csv';

const line = (...cells: Parameters<typeof toCsv>[0][number]) => toCsv([cells]).slice(1, -2);

describe('toCsv', () => {
  it('starts with a UTF-8 mark and ends each line the Windows way', () => {
    expect(toCsv([['Câble', 1], ['Clé', 2]])).toBe('\ufeffCâble;1\r\nClé;2\r\n');
  });

  it('writes numbers with a decimal comma, and leaves negative ones as numbers', () => {
    expect(line(186400, 1.5, -500, -0.25, 0)).toBe('186400;1,5;-500;-0,25;0');
  });

  it('leaves an empty cell for nothing', () => {
    expect(line('a', null, 'b')).toBe('a;;b');
  });

  it('quotes separators, quotes and new lines', () => {
    expect(line('a;b', 'écran 24"', 'x\ny', 'x\ry')).toBe('"a;b";"écran 24""";"x\ny";"x\ry"');
  });

  it('never lets a text run as a formula', () => {
    for (const text of ['=1+1', '+33', '-5', '@SUM(A1)', ' =1+1', '\t=1+1']) expect(line(text)).toBe(`'${text}`);
    expect(line('\r=1')).toBe(`"'\r=1"`);
    expect(line('=HYPERLINK("http://x";"y")')).toBe(`"'=HYPERLINK(""http://x"";""y"")"`);
    expect(line('Clé -5 %', 'a=b')).toBe('Clé -5 %;a=b');
  });
});

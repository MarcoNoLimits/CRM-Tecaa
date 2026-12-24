export type Cell = string | number | null;

/** Excel runs a cell that starts with one of these as a formula, even one that came from a product's name. */
const FORMULA = /^\s*[=+\-@]|^[\t\r]/;

function cell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value).replace('.', ',');
  const text = FORMULA.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A CSV that French Excel opens with a double click: semicolons, decimal commas, and a mark that says it is UTF-8. */
export const toCsv = (rows: Cell[][]) => `\ufeff${rows.map((row) => `${row.map(cell).join(';')}\r\n`).join('')}`;

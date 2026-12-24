import type { ImportRow } from '../hooks/use-shop';
import type { Product } from '../types/schema';
import { formatNumber } from './format';
import { referencePrefix, roundMoney } from './pricing';

// Reads a product list from Excel or CSV, then checks each line. Everything stays on the
// device: nothing is sent before the shopkeeper confirms.

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** An .xlsx is a zip: a tiny file can hide gigabytes, so what comes out is counted too. */
export const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
export const MAX_ROWS = 5000;
const MAX_COLUMNS = 60;

/** Its message is an English text for t(). */
export class ImportError extends Error {}

export const IMPORT_ERRORS = {
  empty: 'This list is empty. Check the file, then try again.',
  titlesOnly: 'This list has titles but no products.',
  tooBig: 'This file is larger than 5 MB. Keep only the product list, or split it into several files.',
  tooLong: 'This list has more than 5,000 lines. Split it into several lists.',
  oldExcel: 'This Excel file is in an old format or has a password. In Excel, save it as .xlsx without a password, then try again.',
  notExcel: 'This file is not an Excel workbook. Save it as .xlsx or .csv, then try again.',
  unreadable: 'This file can’t be read. Try copying the lines and pasting them.',
} as const;

const fail = (reason: keyof typeof IMPORT_ERRORS) => new ImportError(IMPORT_ERRORS[reason]);

/** A number only when Excel stored one with decimals or an exponent, which must not be read again as text. */
export type Cell = string | number;
export type Table = Cell[][];

// ── CSV and pasted lines ────────────────────────────────────────────────────

/** The separator found most often in the first line, outside quotes. */
function findSeparator(text: string): string {
  const line = (text.match(/[^\r\n]+/)?.[0] ?? '').replace(/"[^"]*"/g, '');
  let best = '\t';
  for (const separator of ['\t', ';', ',']) {
    if (line.split(separator).length > line.split(best).length) best = separator;
  }
  return best;
}

export function parseText(source: string): Table {
  if (source.length > MAX_FILE_BYTES) throw fail('tooBig');
  let text = source.replace(/^\ufeff/, '');
  const declared = text.match(/^sep=(.)\r?\n/i);
  if (declared) text = text.slice(declared[0].length);
  const separator = declared?.[1] ?? findSeparator(text);
  // A quote that is never closed would swallow the rest of the list: then quotes are plain characters.
  return splitText(text, separator, true) ?? splitText(text, separator, false) ?? [];
}

function splitText(text: string, separator: string, withQuotes: boolean): Table | null {
  const table: Table = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    if (row.length < MAX_COLUMNS) row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    addRow(table, row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (withQuotes && char === '"' && cell === '') quoted = true;
    else if (char === separator) endCell();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else cell += char;
  }
  if (quoted) return null;
  endRow();
  return table;
}

/** Empty lines are dropped here, so a sheet formatted down to its last line costs nothing. */
function addRow(table: Table, row: Cell[]) {
  if (!row.some((cell) => cell !== '')) return;
  // One more than the limit, for the titles.
  if (table.length > MAX_ROWS) throw fail('tooLong');
  table.push(row);
}

/** Excel saves CSV in Windows-1252 on French computers, and "Unicode text" in UTF-16. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes.includes(0)) throw fail('unreadable');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

// ── Excel ───────────────────────────────────────────────────────────────────

/** Lists the files of a zip and returns a function that reads one of them. */
function openZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end record is in the last 22 bytes, plus a comment of 65,535 at most.
  let end = bytes.length - 22;
  const first = Math.max(0, end - 0xffff);
  while (end >= first && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < first) throw fail('unreadable');

  const files = new Map<string, { method: number; size: number; offset: number }>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw fail('unreadable');
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    files.set(name, { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }

  let budget = MAX_UNZIPPED_BYTES;
  const read = async (name: string): Promise<string> => {
    const file = files.get(name);
    if (!file) return '';
    const start = file.offset + 30 + view.getUint16(file.offset + 26, true) + view.getUint16(file.offset + 28, true);
    const packed = bytes.slice(start, start + file.size);
    if (file.method !== 0 && file.method !== 8) throw fail('unreadable');
    const plain = new Blob([packed]).stream();
    const reader = (file.method === 0 ? plain : plain.pipeThrough(new DecompressionStream('deflate-raw'))).getReader();
    const decoder = new TextDecoder();
    let text = '';
    // Counted piece by piece: the sizes written in the zip can lie.
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      budget -= value.byteLength;
      if (budget < 0) {
        await reader.cancel();
        throw fail('tooBig');
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  };
  return { names: [...files.keys()], read };
}

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const fromCode = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '');

/** Only the five built-in entities and character codes; _x000D_ is how Excel writes control characters. */
const unescapeXml = (text: string) =>
  text
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(lt|gt|amp|quot|apos));/gi, (match, decimal, hex, name) =>
      decimal ? fromCode(Number(decimal)) : hex ? fromCode(Number.parseInt(hex, 16)) : (NAMED[name] ?? match),
    )
    .replace(/_x([\dA-F]{4})_/g, (_, hex) => fromCode(Number.parseInt(hex, 16)));

interface Tag {
  name: string;
  closing: boolean;
  /** <c r="A1"/>, with nothing inside. */
  single: boolean;
  attributes: string;
  /** What follows the tag, up to the next one. */
  text: string;
}

/** Walks through the tags once, in order. Names are kept short so a hostile file can't slow the search down. No DTD is ever read, so entities can't multiply. */
function* tags(xml: string): Generator<Tag> {
  if (/<!(?:DOCTYPE|ENTITY)/i.test(xml)) throw fail('unreadable');
  for (const [, closing, name, attributes, text] of xml.matchAll(/<(\/?)(?:[\w-]{1,40}:)?([\w-]{1,40})([^<>]*)>([^<]*)/g)) {
    yield { name, closing: closing !== '', single: attributes.endsWith('/'), attributes, text };
  }
}

const attribute = (tag: Tag, name: string) => unescapeXml(tag.attributes.match(new RegExp(`\\s${name}=(["'])(.*?)\\1`))?.[2] ?? '');

function readSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  let current = '';
  let phonetic = false;
  for (const tag of tags(xml)) {
    if (tag.name === 'rPh') phonetic = !tag.closing;
    else if (tag.name === 't' && !tag.closing && !phonetic) current += unescapeXml(tag.text);
    else if (tag.name === 'si' && (tag.closing || tag.single)) {
      strings.push(current);
      current = '';
    }
  }
  return strings;
}

/** "C7" is column 2. */
function columnOf(address: string): number {
  let column = 0;
  for (const letter of address.match(/^[A-Z]{1,3}/)?.[0] ?? '') column = column * 26 + letter.charCodeAt(0) - 64;
  return column - 1;
}

function readSheet(xml: string, strings: string[]): Table {
  const table: Table = [];
  let row: Cell[] = [];
  let column = -1;
  let type = '';
  let raw = '';
  let phonetic = false;
  for (const tag of tags(xml)) {
    if (tag.name === 'row') {
      if (tag.closing) addRow(table, row);
      row = [];
      column = -1;
    } else if (tag.name === 'c' && !tag.closing) {
      const address = attribute(tag, 'r');
      column = address ? columnOf(address) : column + 1;
      type = attribute(tag, 't');
      raw = '';
    } else if (tag.name === 'rPh') phonetic = !tag.closing;
    else if ((tag.name === 'v' || (tag.name === 't' && !phonetic)) && !tag.closing) raw += tag.text;
    else if (tag.name === 'c' && column >= 0 && column < MAX_COLUMNS) {
      while (row.length < column) row.push('');
      if (type === 's') row[column] = (strings[Number(raw)] ?? '').trim();
      else if ((type === '' || type === 'n') && /^-?[\d.]+(?:e[+-]?\d+)?$/i.test(raw) && !/^\d+$/.test(raw)) row[column] = Number(raw);
      else row[column] = unescapeXml(raw).trim();
    }
  }
  return table;
}

/** The sheets people see, from left to right. */
async function findSheets({ names, read }: ReturnType<typeof openZip>): Promise<string[]> {
  const targets = new Map<string, string>();
  for (const tag of tags(await read('xl/_rels/workbook.xml.rels'))) {
    if (tag.name === 'Relationship') targets.set(attribute(tag, 'Id'), attribute(tag, 'Target').replace(/^\/?(?:xl\/)?/, 'xl/'));
  }
  const sheets: string[] = [];
  for (const tag of tags(await read('xl/workbook.xml'))) {
    if (tag.name !== 'sheet' || /hidden/i.test(attribute(tag, 'state'))) continue;
    const path = targets.get(attribute(tag, '(?:\\w+:)?id'));
    if (path && names.includes(path)) sheets.push(path);
  }
  return sheets.length ? sheets : names.filter((name) => /^xl\/worksheets\/[^/]+\.xml$/.test(name)).sort();
}

/** The first sheet that has something in it. */
export async function parseExcel(bytes: Uint8Array): Promise<Table> {
  const zip = openZip(bytes);
  if (!zip.names.some((name) => name.startsWith('xl/'))) throw fail('notExcel');
  const strings = readSharedStrings(await zip.read('xl/sharedStrings.xml'));
  for (const sheet of await findSheets(zip)) {
    const table = readSheet(await zip.read(sheet), strings);
    if (table.length) return table;
  }
  return [];
}

/** Goes by what is in the file, since names are often wrong: a .xls that is really text, for example. */
export async function readFile(file: Pick<File, 'size' | 'arrayBuffer'>): Promise<Table> {
  if (file.size > MAX_FILE_BYTES) throw fail('tooBig');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const startsWith = (...start: number[]) => start.every((byte, i) => bytes[i] === byte);
    if (startsWith(0x50, 0x4b)) return await parseExcel(bytes);
    if (startsWith(0xd0, 0xcf, 0x11, 0xe0)) throw fail('oldExcel');
    if (startsWith(0x25, 0x50, 0x44, 0x46)) throw fail('notExcel');
    return parseText(decodeText(bytes));
  } catch (error) {
    throw error instanceof ImportError ? error : fail('unreadable');
  }
}

// ── Columns ─────────────────────────────────────────────────────────────────

export const FIELDS = ['name', 'reference', 'barcode', 'category', 'cost', 'price', 'quantity'] as const;
export type ImportField = (typeof FIELDS)[number];
/** For each field, which column of the list it comes from. */
export type Columns = Record<ImportField, number | null>;

const TITLES: Record<ImportField, string[]> = {
  name: ['nom', 'designation', 'produit', 'article', 'libelle', 'nom du produit', 'nom produit', 'description', 'name', 'product', 'nome', 'descricao'],
  reference: ['reference', 'ref', 'code', 'code article', 'code produit', 'sku', 'referencia'],
  barcode: ['code barres', 'code barre', 'codebarre', 'codebarres', 'code a barres', 'ean', 'ean13', 'gtin', 'barcode', 'codigo de barras'],
  category: ['type', 'categorie', 'category', 'famille', 'rayon'],
  cost: ['prix d achat', 'prix achat', 'pa', 'achat', 'cout', 'cost', 'buying price', 'preco de custo', 'preco fornecedor'],
  price: ['prix de vente', 'prix vente', 'pv', 'vente', 'prix', 'prix unitaire', 'pu', 'price', 'selling price', 'pvp', 'preco'],
  quantity: ['quantite', 'qte', 'stock', 'quantite en stock', 'qty', 'quantity', 'qtd', 'nombre'],
};

/** Without accents, capitals or punctuation, to compare names and titles. */
export const plain = (text: Cell) =>
  String(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

function recognise(titles: Cell[]): Columns {
  const known = titles.map((title) => plain(title).replace(/(?: (?:en|f|fcfa|cfa|xof|ttc))+$/, ''));
  const columns: Columns = { name: null, reference: null, barcode: null, category: null, cost: null, price: null, quantity: null };
  const used = new Set<number>();
  for (const field of FIELDS) {
    for (const word of TITLES[field]) {
      const at = known.findIndex((title, i) => title === word && !used.has(i));
      if (at < 0) continue;
      columns[field] = at;
      used.add(at);
      break;
    }
  }
  return columns;
}

const countFound = (columns: Columns) => FIELDS.filter((field) => columns[field] !== null).length;

export interface ProductList {
  /** Titles of the columns; empty text when a column has none. */
  titles: string[];
  lines: Table;
  columns: Columns;
}

/** Finds the line of titles, even below a heading such as "Stock de décembre". */
export function readList(table: Table): ProductList {
  if (!table.length) throw fail('empty');
  let header = -1;
  let columns = recognise([]);
  for (let i = 0; i < Math.min(10, table.length); i++) {
    const found = recognise(table[i]);
    // One known word is enough on the first line. Further down it could be a product.
    if (countFound(found) > Math.max(countFound(columns), i === 0 ? 0 : 1)) {
      header = i;
      columns = found;
    }
  }
  const lines = table.slice(header + 1);
  if (!lines.length) throw fail('titlesOnly');
  const width = Math.max(...table.map((row) => row.length));
  const titles = Array.from({ length: width }, (_, i) => (header < 0 ? '' : String(table[header][i] ?? '')));
  return { titles, lines, columns: header < 0 ? { ...columns, name: 0 } : columns };
}

// ── Lines ───────────────────────────────────────────────────────────────────

/** What is in the fields on screen, as text. */
export interface Line extends Record<ImportField, string> {
  id: number;
  /** Its place in the list that was read; null when it was added by hand. */
  source: number | null;
}

const GROUPED = /^[1-9]\d{0,2}(?:([.,])\d{3})(?:\1\d{3})*$/;

/** "14 500 FCFA", "14.500" and "14,500.50" as numbers. Null when empty, NaN when it is not an amount. */
export function parseNumber(value: Cell): number | null {
  if (typeof value === 'number') return value >= 0 && value < 1e12 ? value : Number.NaN;
  let text = value.replace(/[\s'’]/g, '').replace(/^(?:[$€]|fcfa|cfa|xof)|(?:[$€]|f?cfa|xof|kz|eur|usd|f)\.?$/gi, '');
  if (text === '') return value.trim() === '' ? null : Number.NaN;
  if (GROUPED.test(text)) text = text.replace(/[.,]/g, '');
  else {
    // Both signs: the last one starts the decimals.
    const mixed = text.match(/^(\d{1,3}(?:([.,])\d{3})+)([.,])(\d+)$/);
    text = mixed && mixed[2] !== mixed[3] ? `${mixed[1].replace(/[.,]/g, '')}.${mixed[4]}` : text.replace(',', '.');
  }
  const number = /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
  return number < 1e12 ? number : Number.NaN;
}

/** Shown the way it was understood, so a wrong reading is visible. */
function showNumber(value: Cell, money: boolean, currency: string): string {
  const number = parseNumber(value);
  if (number === null || Number.isNaN(number)) return String(value).trim();
  const text = formatNumber(money ? roundMoney(number, currency) : number, 3);
  // "1,125" would be read again as 1125; "1,1250" is not.
  return !Number.isInteger(number) && GROUPED.test(text) ? `${text}0` : text;
}

function readField(line: Cell[], field: ImportField, column: number | null, currency: string): string {
  const value = column === null ? '' : (line[column] ?? '');
  if (field === 'cost' || field === 'price' || field === 'quantity') return showNumber(value, field !== 'quantity', currency);
  const text = String(value).replace(/\s+/g, ' ');
  return field === 'reference' ? text.toUpperCase() : text;
}

export const emptyLine = (id: number): Line => ({ id, source: null, name: '', reference: '', barcode: '', category: '', cost: '', price: '', quantity: '' });

export function toLines({ lines, columns }: ProductList, currency = 'XOF'): Line[] {
  return lines.map((cells, i) => {
    const line = { ...emptyLine(i), source: i };
    for (const field of FIELDS) line[field] = readField(cells, field, columns[field], currency);
    return line;
  });
}

/** Another column for one field. What was corrected in the other fields stays. */
export function changeColumn(lines: Line[], list: ProductList, field: ImportField, column: number | null, currency = 'XOF'): Line[] {
  return lines.map((line) => (line.source === null ? line : { ...line, [field]: readField(list.lines[line.source], field, column, currency) }));
}

// ── The check ───────────────────────────────────────────────────────────────

export type LineStatus = 'empty' | 'new' | 'loss' | 'existing' | 'fix';
export type LineProblem = 'noName' | 'noPrice' | 'badPrice' | 'badQuantity' | 'badBarcode' | 'duplicate' | 'otherProduct';

export interface CheckedLine {
  line: Line;
  status: LineStatus;
  problem?: LineProblem;
  /** The field to correct. */
  field?: ImportField;
  /** The reference it gets when none is typed. */
  reference: string;
  /** What is saved; missing while the line is empty or has a problem. */
  row?: ImportRow;
  /** Already in the shop, with other prices than in the list. */
  changesPrice?: boolean;
}

export type KnownProduct = Pick<Product, 'id' | 'name' | 'reference' | 'barcode' | 'price' | 'cost'>;

/** Excel writes long codes as 6,13E+12, and the real digits are lost. */
export const isBrokenBarcode = (code: string) => /^\d(?:[.,]\d+)?e\+?\d+$/i.test(code);

export function checkLines(lines: Line[], products: KnownProduct[], currency = 'XOF'): CheckedLine[] {
  const byBarcode = new Map(products.filter((p) => p.barcode).map((p) => [p.barcode as string, p]));
  const byReference = new Map(products.map((p) => [p.reference, p]));
  const byName = new Map(products.map((p) => [plain(p.name), p]));

  const taken = new Set([...byReference.keys(), ...lines.map((line) => line.reference.trim())]);
  const counters = new Map<string, number>();
  const newReference = (name: string) => {
    const prefix = referencePrefix(name);
    let n = counters.get(prefix) ?? 1;
    while (taken.has(`${prefix}-${String(n).padStart(3, '0')}`)) n++;
    counters.set(prefix, n + 1);
    return `${prefix}-${String(n).padStart(3, '0')}`;
  };

  const seen = new Set<string>();
  return lines.map((line): CheckedLine => {
    if (FIELDS.every((field) => !line[field].trim())) return { line, status: 'empty', reference: '' };

    const name = line.name.trim();
    const typed = line.reference.trim();
    const barcode = line.barcode.replace(/\s/g, '');
    const [cost, price] = [line.cost, line.price].map((text) => {
      const number = parseNumber(text);
      return number === null ? null : roundMoney(number, currency);
    });
    const quantity = parseNumber(line.quantity);
    const sameReference = byReference.get(typed);
    const product = byBarcode.get(barcode) ?? sameReference ?? (name ? byName.get(plain(name)) : undefined);
    const reference = typed || product?.reference || (name && newReference(name));
    const keys = [`name ${plain(name) || name}`, `reference ${reference}`, barcode && `barcode ${barcode}`, product && `product ${product.id}`].filter(Boolean) as string[];

    const fix = (problem: LineProblem, field: ImportField): CheckedLine => ({ line, status: 'fix', problem, field, reference });
    if (!name) return fix('noName', 'name');
    if (!price) return fix(price === null || price === 0 ? 'noPrice' : 'badPrice', 'price');
    if (Number.isNaN(cost)) return fix('badPrice', 'cost');
    if (Number.isNaN(quantity)) return fix('badQuantity', 'quantity');
    if (barcode && (isBrokenBarcode(barcode) || !/^[\w./-]+$/.test(barcode))) return fix('badBarcode', 'barcode');
    if (product && sameReference && sameReference !== product) return fix('otherProduct', 'reference');
    if (keys.some((key) => seen.has(key))) return fix('duplicate', 'name');
    for (const key of keys) seen.add(key);

    const row: ImportRow = { product_id: product?.id ?? null, name, reference, barcode: barcode || null, category: line.category.trim() || null, cost, price, quantity: product ? null : quantity };
    if (product) {
      const changesPrice = price !== Number(product.price) || (cost !== null && cost !== Number(product.cost));
      return { line, status: 'existing', reference, row, changesPrice };
    }
    return { line, status: cost !== null && price < cost ? 'loss' : 'new', reference, row };
  });
}

/** The rows to save: new products, and those already there when their prices should follow the list. */
export const rowsToSave = (checked: CheckedLine[], updatePrices: boolean): ImportRow[] =>
  checked.flatMap(({ status, row, changesPrice }) => (row && (status !== 'existing' || (updatePrices && changesPrice)) ? [row] : []));

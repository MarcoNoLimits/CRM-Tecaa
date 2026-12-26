// @vitest-environment node
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_LISTS, makeWorkbook } from '../components/import/example';
import {
  changeColumn,
  checkLines,
  decodeText,
  emptyLine,
  IMPORT_ERRORS,
  isBrokenBarcode,
  type KnownProduct,
  type Line,
  MAX_FILE_BYTES,
  MAX_ROWS,
  parseExcel,
  parseNumber,
  parseText,
  readFile,
  readList,
  rowsToSave,
  toLines,
} from './import';
import { fr } from './locales/fr';

// ── Building files ──────────────────────────────────────────────────────────

/** A real compressed zip. `claimed` lies about the size of what is inside. */
function zip(files: Record<string, string | Buffer>, claimed?: number): Uint8Array {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = Buffer.from(path);
    const data = deflateRawSync(content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(claimed ?? Buffer.byteLength(content), 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    parts.push(local, name, data);
    index.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(index.length / 2, 10);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, ...index, end]));
}

const sheet = (rows: string) => `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`;
const strings = (...items: string[]) => `<sst>${items.map((item) => `<si>${item}</si>`).join('')}</sst>`;
const workbook = (sheets: string, rels: string) => ({
  'xl/workbook.xml': `<workbook><sheets>${sheets}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships>${rels}</Relationships>`,
});
const file = (content: Uint8Array | string) => new Blob([content as BlobPart]) as unknown as File;
const cp1252 = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'));

// ── Excel ───────────────────────────────────────────────────────────────────

describe('parseExcel', () => {
  it('reads shared strings, inline strings, formulas and gaps', async () => {
    const table = await parseExcel(
      zip({
        'xl/sharedStrings.xml': strings('<t>Nom</t>', '<t>Prix</t>', '<r><t>Clé </t></r><r><t xml:space="preserve">USB 64 Go</t></r><rPh sb="0" eb="1"><t>phon</t></rPh>', '<t>Clavier &amp; souris &#233;&#xE9; &lt;b&gt;</t>'),
        'xl/worksheets/sheet1.xml': sheet(
          '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"/>' +
            '<row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" s="4"/><c r="C3"><f>1+1</f><v>14800</v></c></row>' +
            '<row r="4"><c r="A4" t="s"><v>3</v></c><c r="C4" t="str"><f>A1</f><v>a&amp;b</v></c></row>' +
            '<row r="5"><c r="A5" t="inlineStr"><is><t>Écran</t></is></c><c r="C5"><v>1.25</v></c></row>',
        ),
      }),
    );
    expect(table).toEqual([
      ['Nom', '', 'Prix'],
      ['Clé USB 64 Go', '', '14800'],
      ['Clavier & souris éé <b>', '', 'a&b'],
      ['Écran', '', 1.25],
    ]);
  });

  it('gives back the digits of a barcode stored as a number', async () => {
    const table = await parseExcel(zip({ 'xl/worksheets/sheet1.xml': sheet('<row><c><v>6130012011028</v></c><c><v>6.130012011028E12</v></c></row>') }));
    expect(table[0].map(String)).toEqual(['6130012011028', '6130012011028']);
  });

  it('reads the first visible sheet that is not empty, in the order of the tabs', async () => {
    const files = {
      ...workbook(
        '<sheet name="Caché" state="hidden" r:id="rId3"/><sheet name="Vide" r:id="rId2"/><sheet name="Produits" r:id="rId1"/>',
        '<Relationship Id="rId1" Target="worksheets/sheet9.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="rId3" Target="worksheets/sheet2.xml"/>',
      ),
      'xl/worksheets/sheet1.xml': sheet(''),
      'xl/worksheets/sheet2.xml': sheet('<row><c t="inlineStr"><is><t>secret</t></is></c></row>'),
      'xl/worksheets/sheet9.xml': sheet('<row><c t="inlineStr"><is><t>Clé</t></is></c></row>'),
    };
    expect(await parseExcel(zip(files))).toEqual([['Clé']]);
  });

  it('reads files whose tags have a prefix', async () => {
    const xml = '<x:worksheet xmlns:x="m"><x:sheetData><x:row><x:c r="B1" t="inlineStr"><x:is><x:t>Clé</x:t></x:is></x:c></x:row></x:sheetData></x:worksheet>';
    expect(await parseExcel(zip({ 'xl/worksheets/sheet1.xml': xml }))).toEqual([['', 'Clé']]);
  });

  it('reads the example that people download', async () => {
    const rows = [['Nom', 'Référence', 'Code-barres'], ['Clavier & <souris>', '', '6130012011028'], ['Clé', 'R', 12]];
    expect(await readFile(file(makeWorkbook('Produits', rows)))).toEqual([rows[0], rows[1], ['Clé', 'R', '12']]);
  });
});

describe('hostile and wrong files', () => {
  const readSheetXml = (xml: string) => readFile(file(zip({ 'xl/worksheets/sheet1.xml': xml })));

  it('stops a zip bomb, even when it lies about its size', async () => {
    const bomb = zip({ 'xl/worksheets/sheet1.xml': Buffer.alloc(200 * 1024 * 1024, 32) }, 100);
    expect(bomb.length).toBeLessThan(MAX_FILE_BYTES);
    await expect(readFile(file(bomb))).rejects.toThrow(IMPORT_ERRORS.tooBig);
  });

  it('refuses a workbook with its own XML entities', async () => {
    const xml = `<!DOCTYPE x [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;">]>${sheet('<row><c t="str"><v>&b;</v></c></row>')}`;
    await expect(readSheetXml(xml)).rejects.toThrow(IMPORT_ERRORS.unreadable);
  });

  it('is not slowed down by tags that never close', async () => {
    const start = performance.now();
    await readSheetXml(sheet('<row><c t="str"><v>'.repeat(300_000)));
    await readSheetXml('<row '.repeat(1_000_000));
    expect(performance.now() - start).toBeLessThan(4000);
  });

  it('ignores cells far to the right', async () => {
    const table = await readSheetXml(sheet('<row><c r="A1"><v>1</v></c><c r="XFD1"><v>2</v></c></row>'));
    expect(table).toEqual([['1']]);
  });

  it('refuses too many lines, but not empty ones', async () => {
    const row = '<row><c><v>1</v></c></row>';
    await expect(readSheetXml(sheet(row.repeat(MAX_ROWS + 2)))).rejects.toThrow(IMPORT_ERRORS.tooLong);
    expect(await readSheetXml(sheet(row + '<row><c s="1"/></row>'.repeat(100_000)))).toHaveLength(1);
    expect(() => parseText('Clé;1\n'.repeat(MAX_ROWS + 2))).toThrow(IMPORT_ERRORS.tooLong);
  });

  it('says what is wrong with other files', async () => {
    const arrayBuffer = () => Promise.reject(new Error('must not be read'));
    await expect(readFile({ size: MAX_FILE_BYTES + 1, arrayBuffer })).rejects.toThrow(IMPORT_ERRORS.tooBig);
    await expect(readFile(file(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1])))).rejects.toThrow(IMPORT_ERRORS.oldExcel);
    await expect(readFile(file('%PDF-1.4'))).rejects.toThrow(IMPORT_ERRORS.notExcel);
    await expect(readFile(file(zip({ 'word/document.xml': '<a/>' })))).rejects.toThrow(IMPORT_ERRORS.notExcel);
    await expect(readFile(file(new Uint8Array([0x89, 0x50, 0, 0])))).rejects.toThrow(IMPORT_ERRORS.unreadable);
    await expect(readFile(file(zip({ 'xl/worksheets/sheet1.xml': sheet('') }).slice(0, 60)))).rejects.toThrow(IMPORT_ERRORS.unreadable);
  });

  it('has every message in French', () => {
    for (const message of Object.values(IMPORT_ERRORS)) expect(fr[message], message).toBeTruthy();
  });
});

// ── Text ────────────────────────────────────────────────────────────────────

describe('parseText', () => {
  it.each([[';'], [','], ['\t']])('finds the separator %j', (separator) => {
    expect(parseText(`Nom${separator}Prix\r\nClé${separator}500\r\n`)).toEqual([['Nom', 'Prix'], ['Clé', '500']]);
  });

  it('keeps separators, quotes and new lines inside quoted cells', () => {
    expect(parseText('Nom;Prix\n"Clé ""mini""; 64 Go\nboîte bleue";14800\n')).toEqual([['Nom', 'Prix'], ['Clé "mini"; 64 Go\nboîte bleue', '14800']]);
  });

  it('copes with inches and quotes that never close', () => {
    expect(parseText('Nom;Prix\nTuyau 1/2";500\n"Coude;300\nVis;5')).toEqual([['Nom', 'Prix'], ['Tuyau 1/2"', '500'], ['"Coude', '300'], ['Vis', '5']]);
  });

  it('drops the byte mark, empty lines and the sep= line', () => {
    expect(parseText('\ufeffsep=;\r\nNom;Prix\r\n;\r\n\r\nClé;5\r\n  ;  \r\n')).toEqual([['Nom', 'Prix'], ['Clé', '5']]);
  });

  it('reads UTF-8, Windows-1252 and UTF-16', async () => {
    const text = 'Désignation;Prix\nCâble à fibre;500';
    const expected = [['Désignation', 'Prix'], ['Câble à fibre', '500']];
    expect(await readFile(file(text))).toEqual(expected);
    expect(await readFile(file(cp1252(text)))).toEqual(expected);
    expect(await readFile(file(new Uint8Array(Buffer.from(`\ufeff${text}`, 'utf16le'))))).toEqual(expected);
    expect(decodeText(new Uint8Array([0x80, 0x9c]))).toBe('€œ');
  });
});

describe('parseNumber', () => {
  it.each([
    ['14500', 14500],
    ['14 500', 14500],
    ['14\u00a0500', 14500],
    ['14\u202f500 FCFA', 14500],
    ['14.500', 14500],
    ['14,500', 14500],
    ['1.234.500', 1234500],
    ['14,500.50', 14500.5],
    ['14.500,50', 14500.5],
    ['14 500,50', 14500.5],
    ["14'500", 14500],
    ['500 F', 500],
    ['500 F CFA', 500],
    ['$12.50', 12.5],
    ['1,5', 1.5],
    ['0,500', 0.5],
    ['0', 0],
    [1.125, 1.125],
    ['', null],
    ['  ', null],
  ])('reads %j as %j', (text, expected) => expect(parseNumber(text)).toBe(expected));

  it.each(['abc', '-5', '12 kg', '1.2.3', 'F', '6130012011028', '#N/A', -3])('refuses %j', (text) => expect(parseNumber(text)).toBeNaN());
});

// ── Columns and lines ───────────────────────────────────────────────────────

describe('readList', () => {
  it('recognises titles in any order, with accents, capitals and a currency', () => {
    const list = readList([['QTÉ', 'Prix de vente (FCFA)', 'Désignation', 'Rayon', 'Code-barres', 'P.A', 'Réf.'], ['1', '2', '3', '4', '5', '6', '7']]);
    expect(list.columns).toEqual({ quantity: 0, price: 1, name: 2, barcode: 4, category: 3, cost: null, reference: 6 });
    expect(list.lines).toHaveLength(1);
  });

  it.each(['Type', 'CATÉGORIE', 'Categorie', 'Category', 'famille', 'Rayon'])('takes the column "%s" for the type', (title) => {
    expect(readList([['Nom', title, 'PV'], ['Clé', 'Accessoires', '500']]).columns.category).toBe(1);
  });

  it('skips a heading above the titles', () => {
    const list = readList([['Stock de décembre'], ['Produit', 'PV'], ['Clé', '500']]);
    expect(list.titles).toEqual(['Produit', 'PV']);
    expect(list.lines).toEqual([['Clé', '500']]);
  });

  it('keeps every line when there are no titles', () => {
    const list = readList([['Clé', '500'], ['Souris', '600', '3']]);
    expect(list).toMatchObject({ titles: ['', '', ''], columns: { name: 0, price: null } });
    expect(list.lines).toHaveLength(2);
  });

  it('refuses an empty list and one with titles only', () => {
    expect(() => readList([])).toThrow(IMPORT_ERRORS.empty);
    expect(() => readList([['Nom', 'Prix']])).toThrow(IMPORT_ERRORS.titlesOnly);
  });
});

describe('toLines and changeColumn', () => {
  const list = readList([['Nom', 'Réf', 'PA', 'PV', 'Qté', 'PV gros'], ['Clé\nUSB 64 Go', 'cle-1', 333.333, '14.500', 1.125, '13000']]);

  it('shows numbers the way they were understood', () => {
    const [line] = toLines(list);
    expect(line).toMatchObject({ name: 'Clé USB 64 Go', reference: 'CLE-1', cost: '333', price: '14\u00a0500', quantity: '1,1250' });
    expect(parseNumber(line.quantity)).toBe(1.125);
    expect(toLines(list, 'EUR')[0].cost).toBe('333,33');
  });

  it('changes one column and keeps corrections and added lines', () => {
    const lines = [{ ...toLines(list)[0], name: 'Clé corrigé' }, { ...emptyLine(9), price: '5' }];
    const changed = changeColumn(lines, list, 'price', 5);
    expect(changed.map((line) => [line.name, line.price])).toEqual([['Clé corrigé', '13\u00a0000'], ['', '5']]);
    expect(changeColumn(lines, list, 'price', null)[0].price).toBe('');
  });
});

// ── The check ───────────────────────────────────────────────────────────────

const PRODUCTS: KnownProduct[] = [
  { id: 'key', name: 'Clé USB 64 Go', reference: 'CLE-001', barcode: '6130012004518', price: 14500, cost: 12600 },
  { id: 'mouse', name: 'Souris USB', reference: 'SOU-001', barcode: null, price: 650, cost: 540 },
];
let id = 0;
const line = (values: Partial<Line>): Line => ({ ...emptyLine(id++), ...values });
const check = (...values: Array<Partial<Line>>) => checkLines(values.map(line), PRODUCTS);

describe('checkLines', () => {
  it('checks the example list', () => {
    const checked = checkLines(toLines(readList(EXAMPLE_LISTS.fr)), PRODUCTS);
    expect(checked.map((c) => c.problem ?? c.status)).toEqual(['existing', 'new', 'new', 'new', 'noPrice', 'new', 'existing', 'new', 'badBarcode', 'loss', 'new']);
    expect(checked[1].reference).toBe('SUP-001');
    // The same problems on the same lines in English.
    const english = checkLines(toLines(readList(EXAMPLE_LISTS.en)), PRODUCTS);
    expect(english.map((c) => c.problem)).toEqual(checked.map((c) => c.problem));
  });

  it.each([
    [{ price: '5' }, 'noName', 'name'],
    [{ name: 'A' }, 'noPrice', 'price'],
    [{ name: 'A', price: '0' }, 'noPrice', 'price'],
    [{ name: 'A', price: 'cher' }, 'badPrice', 'price'],
    [{ name: 'A', price: '5', cost: '?' }, 'badPrice', 'cost'],
    [{ name: 'A', price: '5', quantity: '-2' }, 'badQuantity', 'quantity'],
    [{ name: 'A', price: '5', barcode: '2E+12' }, 'badBarcode', 'barcode'],
    [{ name: 'A', price: '5', barcode: '2E12' }, 'badBarcode', 'barcode'],
    [{ name: 'A', price: '5', barcode: '6130012004518', reference: 'SOU-001' }, 'otherProduct', 'reference'],
  ])('%j is %s', (values, problem, field) => {
    expect(check(values)[0]).toMatchObject({ status: 'fix', problem, field });
    expect(check(values)[0].row).toBeUndefined();
  });

  it('does not take ordinary codes for broken ones', () => {
    expect(['6130012011028', 'A12-E5', '12E', 'E12'].some(isBrokenBarcode)).toBe(false);
  });

  it('finds duplicates by name, reference, barcode or product, and keeps the first', () => {
    const statuses = (...values: Array<Partial<Line>>) => check(...values).map((c) => c.problem ?? c.status);
    expect(statuses({ name: 'Câble', price: '5' }, { name: ' CABLE ', price: '6' })).toEqual(['new', 'duplicate']);
    expect(statuses({ name: 'A', price: '5', reference: 'X' }, { name: 'B', price: '6', reference: 'X' })).toEqual(['new', 'duplicate']);
    expect(statuses({ name: 'A', price: '5', barcode: '1 23' }, { name: 'B', price: '6', barcode: '123' })).toEqual(['new', 'duplicate']);
    expect(statuses({ name: 'Clé', price: '5', reference: 'CLE-001' }, { name: 'Boîte', price: '6', barcode: '6130012004518' })).toEqual(['existing', 'duplicate']);
    // A line that will not be saved does not block the good one.
    expect(statuses({ name: 'Câble' }, { name: 'Câble', price: '6' })).toEqual(['noPrice', 'new']);
  });

  it('gives new references that nobody uses, in the list or in the shop', () => {
    const checked = check({ name: 'Clé longue', price: '5' }, { name: 'Clé ronde', price: '5' }, { name: 'Autre', price: '5', reference: 'CLE-002' });
    expect(checked.map((c) => c.reference)).toEqual(['CLE-003', 'CLE-004', 'CLE-002']);
  });

  it('never sends a quantity for a product already in the shop', () => {
    const [known, fresh] = check({ name: 'clé usb 64 GO', price: '14 800', quantity: '10' }, { name: 'Hub', price: '100', cost: '80', quantity: '2,5' });
    expect(known.row).toEqual({ product_id: 'key', name: 'clé usb 64 GO', reference: 'CLE-001', barcode: null, category: null, cost: null, price: 14800, quantity: null });
    expect(fresh.row).toEqual({ product_id: null, name: 'Hub', reference: 'HUB-001', barcode: null, category: null, cost: 80, price: 100, quantity: 2.5 });
  });

  it('sends the type without extra spaces, and nothing for an empty one', () => {
    const list = readList([['Nom', 'Rayon', 'PV'], ['Hub', ' Petit  matériel ', '100'], ['Câble', ' ', '200']]);
    expect(checkLines(toLines(list), PRODUCTS).map((c) => c.row?.category)).toEqual(['Petit matériel', null]);
  });

  it('saves nothing for empty lines, lines to correct and prices that did not change', () => {
    const checked = check({}, { name: 'X' }, { name: 'Clé USB 64 Go', price: '14500' }, { name: 'Souris USB', price: '650', cost: '500' }, { name: 'Hub', price: '100' });
    expect(checked[0].status).toBe('empty');
    expect(rowsToSave(checked, true).map((row) => row.name)).toEqual(['Souris USB', 'Hub']);
    expect(rowsToSave(checked, false).map((row) => row.name)).toEqual(['Hub']);
  });

  it('reads and checks 2000 rows quickly', async () => {
    const rows = Array.from({ length: 2000 }, (_, i) => `<row><c t="inlineStr"><is><t>Produit ${i}</t></is></c><c><v>${i + 1}</v></c><c><v>${6130000000000 + i}</v></c></row>`);
    const titles = '<row><c t="inlineStr"><is><t>Nom</t></is></c><c t="inlineStr"><is><t>Prix</t></is></c><c t="inlineStr"><is><t>EAN</t></is></c></row>';
    const content = zip({ 'xl/worksheets/sheet1.xml': sheet(titles + rows.join('')) });
    const start = performance.now();
    const checked = checkLines(toLines(readList(await readFile(file(content)))), PRODUCTS);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(checked.filter((c) => c.status === 'new')).toHaveLength(2000);
    expect(checked[1999].reference).toBe('PRO-2000');
  });
});

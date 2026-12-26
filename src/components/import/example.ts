import { getLanguage, type Language } from '../../lib/i18n';
import type { Table } from '../../lib/import';

/** A list as shops really keep them: short titles, a missing price, a barcode broken by Excel, a product sold at a loss. */
export const EXAMPLE_LISTS: Record<Language, Table> = {
  fr: [
    ['Désignation', 'Réf', 'Code barre', 'Type', 'PA', 'PV', 'Qté'],
    ['Clé USB 64 Go', 'CLE-001', '6130012004518', 'Accessoires', '4300', '6500', '10'],
    ['Support PC portable', '', '6130012011028', 'Accessoires', '5500', '9000', '12'],
    ['Câble HDMI 2 m', '', '6130012011035', 'Accessoires', '1600', '3500', '40'],
    ['Casque Bluetooth', 'CAS-050', '6130012011042', 'Accessoires', '8000', '13 000', '12'],
    ['Webcam Full HD', '', '6130012011059', 'Accessoires', '9500', '', '8'],
    ['Batterie externe 20 000 mAh', '', '6130012011066', 'Énergie', '10500', '16000', '15'],
    ['Souris USB', '', '6130012001180', 'Accessoires', '1400', '2750', '20'],
    ['Hub USB 4 ports', '', '6130012011073', 'Accessoires', '3000', '5500', '24'],
    ['Adaptateur HDMI vers VGA', '', '6,13001E+12', 'Accessoires', '2200', '4000', '30'],
    ['Tapis de souris', '', '', '', '1000', '900', '30'],
    ['SSD externe 500 Go', '', '6130012011097', 'Stockage', '36000', '45000', '6'],
  ],
  en: [
    ['Product', 'Ref', 'Barcode', 'Type', 'Buying price', 'Selling price', 'Quantity'],
    ['USB key 64 GB', 'USB-001', '6130012004518', 'Accessories', '4300', '6500', '10'],
    ['Laptop stand', '', '6130012011028', 'Accessories', '5500', '9000', '12'],
    ['HDMI cable 2 m', '', '6130012011035', 'Accessories', '1600', '3500', '40'],
    ['Bluetooth headset', 'BLU-050', '6130012011042', 'Accessories', '8000', '13,000', '12'],
    ['Webcam Full HD', '', '6130012011059', 'Accessories', '9500', '', '8'],
    ['Power bank 20,000 mAh', '', '6130012011066', 'Power', '10500', '16000', '15'],
    ['USB mouse', '', '6130012001180', 'Accessories', '1400', '2750', '20'],
    ['USB hub, 4 ports', '', '6130012011073', 'Accessories', '3000', '5500', '24'],
    ['HDMI to VGA adapter', '', '6.13001E+12', 'Accessories', '2200', '4000', '30'],
    ['Mouse pad', '', '', '', '1000', '900', '30'],
    ['External SSD 500 GB', '', '6130012011097', 'Storage', '36000', '45000', '6'],
  ],
};

export const exampleList = () => EXAMPLE_LISTS[getLanguage()];

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

/** A zip whose files are not compressed, which is enough for a small workbook. */
function zip(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const index: Uint8Array[] = [];
  const numbers = (...values: Array<[number, 2 | 4]>) => {
    const view = new DataView(new ArrayBuffer(values.reduce((sum, [, size]) => sum + size, 0)));
    let at = 0;
    for (const [value, size] of values) {
      if (size === 2) view.setUint16(at, value, true);
      else view.setUint32(at, value, true);
      at += size;
    }
    return new Uint8Array(view.buffer);
  };
  const length = (list: Uint8Array[]) => list.reduce((sum, part) => sum + part.length, 0);
  for (const [path, content] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(content);
    // Version, flags, method (0: not compressed), time, date (1 January 1980), checksum, both sizes, name, extra.
    const about: Array<[number, 2 | 4]> = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    index.push(numbers([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [length(parts), 4]), name);
    parts.push(numbers([0x04034b50, 4], ...about), name, data);
  }
  const count = Object.keys(files).length;
  const end = numbers([0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [length(index), 4], [length(parts), 4], [0, 2]);
  const all = [...parts, ...index, end];
  const bytes = new Uint8Array(length(all));
  let at = 0;
  for (const part of all) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const SCHEMAS = 'http://schemas.openxmlformats.org';
const MAIN = `xmlns="${SCHEMAS}/spreadsheetml/2006/main"`;

/** An .xlsx to fill in. Its barcode column is text, so Excel leaves long codes alone; a CSV can't say that. */
export function makeWorkbook(sheetName: string, rows: Array<Array<string | number>>, textColumn = 3): Uint8Array {
  const cell = (value: string | number, column: number) => {
    const style = column + 1 === textColumn ? ' s="1"' : '';
    return typeof value === 'number' ? `<c${style}><v>${value}</v></c>` : `<c${style} t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
  };
  return zip({
    '[Content_Types].xml': `${XML}<Types xmlns="${SCHEMAS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="${SCHEMAS}/package/2006/relationships"><Relationship Id="rId1" Type="${SCHEMAS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook ${MAIN} xmlns:r="${SCHEMAS}/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${SCHEMAS}/package/2006/relationships"><Relationship Id="rId1" Type="${SCHEMAS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${SCHEMAS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    // Style 1 is number format 49: text.
    'xl/styles.xml': `${XML}<styleSheet ${MAIN}><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf numFmtId="49" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${XML}<worksheet ${MAIN}><cols><col min="1" max="1" width="32" customWidth="1"/><col min="${textColumn}" max="${textColumn}" width="20" style="1" customWidth="1"/></cols><sheetData>${rows.map((row) => `<row>${row.map(cell).join('')}</row>`).join('')}</sheetData></worksheet>`,
  });
}

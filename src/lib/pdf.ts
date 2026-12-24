import type { DocumentItem, DocumentWithDetails, Org, ShopDocument } from '../types/schema';
import {
  documentDetails,
  documentName,
  documentNumber,
  documentSums,
  labelled,
  lineDiscount,
  paperDate,
  quantity,
  TYPE_NAMES,
  type PaperRow,
} from './documents';
import { currencySymbol, money } from './format';
import { getLanguage, t } from './i18n';

// Millimetres on an A4 page.
const LEFT = 18;
const RIGHT = 192;
const BOTTOM = 272;
/** Space between the table's edge and its text. */
const PAD = 3;

const BLACK = 0;
const GREY = 85;
const RULE = 215;

/** The accented and typographic characters the built-in PDF fonts have besides Latin-1 (Windows-1252). */
const EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
/** Letters of Bambara and other languages of the region, and signs, that those fonts do not have. */
const NEAREST: Record<string, string> = {
  ɛ: 'e', Ɛ: 'E', ɔ: 'o', Ɔ: 'O', ŋ: 'ng', Ŋ: 'Ng', ɲ: 'ny', Ɲ: 'Ny', ɓ: 'b', Ɓ: 'B', ɗ: 'd', Ɗ: 'D', ƙ: 'k', Ƙ: 'K', ƴ: 'y', Ƴ: 'Y',
  '−': '-', '‑': '-', '‐': '-', '′': "'", '″': '"', '≤': '<=', '≥': '>=',
};

/**
 * One character outside the built-in fonts spoils the whole line, so each one is replaced by the nearest
 * the fonts have. Special spaces become plain ones: jsPDF does not know their width and would misalign amounts.
 */
export function pdfText(text: string): string {
  const known = (char: string) => /[\n\x20-\x7e\xa1-\xac\xae-\xff]/.test(char) || EXTRA.includes(char);
  let result = '';
  for (const char of text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\S\n]/g, ' ')) {
    if (known(char)) result += char;
    else if (char in NEAREST) result += NEAREST[char];
    else {
      const base = char.normalize('NFKD').replace(/\p{M}/gu, '');
      // Letters of other alphabets show as ?, emoji and invisible marks are left out.
      result += base && [...base].every(known) ? base : /\p{L}|\p{N}/u.test(char) ? '?' : '';
    }
  }
  return result;
}

/** "14 500": in the table the currency is in the column's title. */
const amount = (value: number) => money(value).slice(0, -currencySymbol().length).trim();

/**
 * Builds the A4 document. jsPDF is loaded only when someone needs it.
 * `source` is the invoice a credit note cancels, to name it on the credit note.
 */
export async function documentPdf(doc: DocumentWithDetails, org: Org, source?: ShopDocument | null): Promise<File> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const title = documentName(doc);
  pdf.setProperties({ title: pdfText(title), author: pdfText(org.name) });
  pdf.setLanguage(getLanguage());

  let y = 24;
  const style = (size: number, bold = false, colour = BLACK) =>
    pdf.setFontSize(size).setFont('helvetica', bold ? 'bold' : 'normal').setTextColor(colour);
  const wrap = (text: string, width: number) => pdf.splitTextToSize(pdfText(text), width) as string[];
  const write = (text: string, x: number, align: 'left' | 'right' = 'left') => pdf.text(pdfText(text), x, y, { align });
  const rule = (at: number, from = LEFT, colour = RULE) => pdf.setLineWidth(0.25).setDrawColor(colour).line(from, at, RIGHT, at);
  /** Starts a new page when `height` does not fit on this one. */
  const makeRoom = (height: number, onNewPage?: () => void) => {
    if (y + height <= BOTTOM) return;
    pdf.addPage();
    y = 22;
    onNewPage?.();
  };
  /** Text that may run over several pages. */
  const paragraph = (text: string) => {
    for (const line of wrap(text, RIGHT - LEFT)) {
      makeRoom(5);
      pdf.text(line, LEFT, y);
      y += 5;
    }
  };

  // Who sells, and which document this is
  style(16, true);
  write(t(TYPE_NAMES[doc.type]), RIGHT, 'right');
  for (const line of wrap(org.name, 108)) {
    pdf.text(line, LEFT, y);
    y += 7;
  }
  style(10, false, GREY);
  const about = [org.address, org.phone, org.tax_id && labelled(t('Tax number'), org.tax_id)].filter(Boolean).join('\n');
  for (const line of about ? wrap(about, 108) : []) {
    pdf.text(line, LEFT, y);
    y += 5;
  }
  const below = y;
  y = 31;
  style(11);
  write(documentNumber(doc), RIGHT, 'right');
  if (doc.status === 'cancelled') {
    y += 6;
    style(11, true);
    write(t('Cancelled'), RIGHT, 'right');
  }
  y = Math.max(below, y + 6) + 8;

  // Customer, dates and delivery, three to a row
  const phone = doc.contacts?.phone ?? doc.companies?.phone;
  const fields: Array<PaperRow & { more?: string | null }> = [
    ...(doc.customer_name ? [{ label: t('Customer'), value: doc.customer_name, more: phone }] : []),
    { label: t('Date'), value: paperDate(doc.created_at) },
    ...(doc.type === 'credit_note' && source ? [{ label: t('Cancels'), value: documentName(source) }] : []),
    ...documentDetails(doc),
  ];
  for (let i = 0; i < fields.length; i += 3) {
    const top = y;
    let end = y;
    fields.slice(i, i + 3).forEach(({ label, value, more }, column) => {
      const x = LEFT + column * 60;
      y = top;
      style(9, false, GREY);
      write(label, x);
      y += 5.5;
      style(11, i + column === 0 && Boolean(doc.customer_name));
      for (const line of wrap(value, 54)) {
        pdf.text(line, x, y);
        y += 5;
      }
      if (more) {
        style(10, false, GREY);
        write(more, x);
        y += 5;
      }
      end = Math.max(end, y);
    });
    y = end + 5;
  }
  y += 3;

  // Lines
  const sums = documentSums(doc);
  const discounted = sums !== null && doc.document_items.some((item) => lineDiscount(item));
  const right = RIGHT - PAD;
  const columns: Array<{ title: string; x: number; text: (item: DocumentItem) => string }> = sums
    ? [
        { title: t('Quantity'), x: discounted ? 102 : 114, text: (item) => quantity(item.quantity) },
        { title: t('Unit price'), x: discounted ? 131 : 150, text: (item) => amount(item.unit_price) },
        ...(discounted
          ? [
              {
                title: t('Discount'),
                x: 157,
                text: (item: DocumentItem) => (item.discount_unit === 'percent' ? lineDiscount(item) : lineDiscount(item) && amount(item.discount)),
              },
            ]
          : []),
        { title: currencySymbol(), x: right, text: (item) => amount(item.total) },
      ]
    : [{ title: t('Quantity'), x: right, text: (item) => quantity(item.quantity) }];
  const nameWidth = columns[0].x - LEFT - PAD - 18;

  const header = () => {
    pdf.setFillColor(248, 248, 248).rect(LEFT, y - 5.5, RIGHT - LEFT, 9, 'F');
    style(9, false, GREY);
    write(t('Product'), LEFT + PAD);
    for (const { title: text, x } of columns) write(text, x, 'right');
    rule(y + 3.5);
    y += 10;
  };
  header();
  for (const item of doc.document_items) {
    style(10, true);
    const name = wrap(item.name, nameWidth);
    style(9);
    const serials = item.serials?.length
      ? wrap(t('Serial number: {serials}|Serial numbers: {serials}', { count: item.serials.length, serials: item.serials.join(', ') }), nameWidth)
      : [];
    const small = [...(item.reference ? wrap(item.reference, nameWidth) : []), ...serials];
    // A line stays on one page, unless its serial numbers would fill most of one.
    makeRoom(Math.min((name.length + small.length) * 5, 120), header);
    style(10);
    for (const { x, text } of columns) write(text(item), x, 'right');
    for (const line of name) {
      makeRoom(5, header);
      style(10, true);
      pdf.text(line, LEFT + PAD, y);
      y += 5;
    }
    for (const line of small) {
      makeRoom(5, header);
      style(9, false, GREY);
      pdf.text(line, LEFT + PAD, y);
      y += 4.5;
    }
    rule(y - 1.5);
    y += 5;
  }

  // Amounts
  if (sums) {
    const from = 108;
    const row = ({ label, value }: PaperRow, size = 10, bold = false, colour = BLACK) => {
      style(size, bold, colour);
      write(label, from);
      write(value, right, 'right');
      y += 6;
    };
    const after = sums.paid.length + (sums.tax ? 1 : 0) + (sums.owed ? 1 : 0);
    y += 2;
    makeRoom((sums.before.length + after) * 6 + 14);
    for (const line of sums.before) row(line);
    rule(y - 2, from, BLACK);
    y += 5;
    row({ label: t('Total'), value: sums.total }, 14, true);
    if (sums.tax) row(sums.tax, 9, false, GREY);
    if (sums.paid.length > 0) y += 2;
    for (const line of sums.paid) row(line);
    if (sums.owed) {
      y += 1.5;
      row({ label: t('Still to pay'), value: sums.owed }, 12, true);
    }
  }

  if (doc.notes) {
    y += 6;
    style(10);
    paragraph(doc.type === 'credit_note' ? labelled(t('Reason'), doc.notes) : doc.notes);
  }
  if (!sums) {
    y += 8;
    makeRoom(24);
    style(10);
    write(t('Received by (name and signature)'), LEFT);
    y += 20;
    pdf.setLineWidth(0.25).setDrawColor(BLACK).line(LEFT, y, LEFT + 90, y);
    y += 4;
  }
  if (org.receipt_note) {
    y += 6;
    style(10, false, GREY);
    paragraph(org.receipt_note);
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; pages > 1 && page <= pages; page++) {
    pdf.setPage(page);
    y = 287;
    style(9, false, GREY);
    write(title, LEFT);
    write(`${page} / ${pages}`, RIGHT, 'right');
  }

  const name = title.replace(/[^\p{L}\p{N}]+/gu, '-');
  return new File([pdf.output('blob')], `${name}.pdf`, { type: 'application/pdf' });
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

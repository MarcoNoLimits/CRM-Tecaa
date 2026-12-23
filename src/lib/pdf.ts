import type { DocumentWithDetails, Org } from '../types/schema';
import { documentNumber, METHOD_NAMES, quantity, taxBreakdown, TYPE_NAMES } from './documents';
import { format, formatNumber, money } from './format';
import { t } from './i18n';

const LEFT = 18;
const RIGHT = 192;
const BOTTOM = 270;

/** Builds the A4 document. jsPDF is loaded only when someone needs it. */
export async function documentPdf(doc: DocumentWithDetails, org: Org): Promise<File> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  // The built-in font covers French, Portuguese and English but not the non-breaking space.
  const clean = (text: string) => text.replace(/\u00a0/g, ' ').replace(/[’‘]/g, "'").replace(/œ/g, 'oe').replace(/Œ/g, 'OE');
  const write = (text: string, x: number, y: number, align: 'left' | 'right' = 'left') => pdf.text(clean(text), x, y, { align });
  const style = (size: number, bold = false) => pdf.setFontSize(size).setFont('helvetica', bold ? 'bold' : 'normal');
  const line = (y: number) => pdf.setDrawColor(190).line(LEFT, y, RIGHT, y);

  // Business
  style(15, true);
  write(org.name, LEFT, 24);
  style(10);
  const details = [org.address, org.phone, org.tax_id && `${t('Tax number')}: ${org.tax_id}`].filter(Boolean) as string[];
  details.forEach((text, i) => write(text, LEFT, 30 + i * 5));

  // Document
  style(17, true);
  write(t(TYPE_NAMES[doc.type]), RIGHT, 24, 'right');
  style(10);
  write(documentNumber(doc), RIGHT, 30, 'right');
  write(`${t('Date')}: ${format(new Date(doc.created_at), 'dd/MM/yyyy')}`, RIGHT, 35, 'right');
  if (doc.due_date) {
    const label = doc.type === 'invoice' ? t('Pay before') : t('Valid until');
    write(`${label}: ${format(new Date(`${doc.due_date}T12:00:00`), 'dd/MM/yyyy')}`, RIGHT, 40, 'right');
  }

  // Customer
  let y = 56;
  if (doc.customer_name) {
    style(9);
    write(t('Customer'), LEFT, y);
    style(11, true);
    const name = pdf.splitTextToSize(clean(doc.customer_name), 110) as string[];
    pdf.text(name, LEFT, y + 6);
    y += 6 + name.length * 5;
    if (doc.contacts?.phone) {
      style(10);
      write(doc.contacts.phone, LEFT, y);
      y += 5;
    }
    y += 6;
  }

  // Lines
  const priced = doc.type !== 'delivery_note';
  const header = () => {
    style(9, true);
    write(t('Description'), LEFT, y);
    write(t('Quantity'), priced ? 122 : RIGHT, y, 'right');
    if (priced) {
      write(t('Unit price'), 156, y, 'right');
      write(t('Total'), RIGHT, y, 'right');
    }
    line(y + 2.5);
    y += 9;
    style(10);
  };
  const makeRoom = (height: number, repeatHeader = false) => {
    if (y + height <= BOTTOM) return;
    pdf.addPage();
    y = 22;
    if (repeatHeader) header();
  };
  header();
  for (const item of doc.document_items) {
    const name = pdf.splitTextToSize(clean(item.name), priced ? 86 : 140) as string[];
    makeRoom(name.length * 5 + 2, true);
    pdf.text(name, LEFT, y);
    write(quantity(item.quantity), priced ? 122 : RIGHT, y, 'right');
    if (priced) {
      write(money(item.unit_price), 156, y, 'right');
      write(money(item.quantity * item.unit_price), RIGHT, y, 'right');
    }
    y += name.length * 5 + 2;
  }
  line(y);
  y += 8;

  // Totals
  if (priced) {
    const rows: Array<[label: string, value: string, bold?: boolean]> = [];
    if (doc.discount > 0) rows.push([t('Discount'), `-${money(doc.discount)}`]);
    if (doc.tax_rate > 0) {
      const { base, tax } = taxBreakdown(doc.total, doc.tax_rate);
      rows.push([t('Total before tax'), money(base)]);
      rows.push([t('Tax {rate}%', { rate: formatNumber(doc.tax_rate, 2) }), money(tax)]);
    }
    rows.push([t('Total'), money(doc.total), true]);
    for (const payment of doc.payments) rows.push([t(METHOD_NAMES[payment.method]), money(payment.amount)]);
    if (doc.owed > 0) rows.push([t('Still to pay'), money(doc.owed), true]);
    makeRoom(rows.length * 6);
    for (const [label, value, bold] of rows) {
      style(bold ? 12 : 10, bold);
      write(label, 122, y);
      write(value, RIGHT, y, 'right');
      y += bold ? 7 : 6;
    }
  }

  const closing = [doc.notes, org.receipt_note].filter(Boolean).join('\n\n');
  style(10);
  if (closing) {
    const text = pdf.splitTextToSize(clean(closing), 174) as string[];
    y += 8;
    makeRoom(text.length * 5);
    pdf.text(text, LEFT, y);
    y += text.length * 5;
  }
  if (doc.type === 'delivery_note') {
    y += 16;
    makeRoom(20);
    write(t('Received by (name and signature)'), LEFT, y);
    line(y + 16);
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; pages > 1 && page <= pages; page++) {
    pdf.setPage(page);
    style(8);
    write(`${page} / ${pages}`, RIGHT, 288, 'right');
  }

  const name = `${t(TYPE_NAMES[doc.type])} ${documentNumber(doc)}`.replace(/[^\p{L}\p{N}]+/gu, '-');
  return new File([pdf.output('blob')], `${name}.pdf`, { type: 'application/pdf' });
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

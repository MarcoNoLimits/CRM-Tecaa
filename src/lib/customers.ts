import type { Company, ContactWithCompany, Debts, DocumentWithDetails, ShopDocument } from '../types/schema';
import { fullName } from './documents';
import { formatNumber } from './format';
import { t } from './i18n';

/** How a customer buys on credit. The same three columns exist on contacts and companies. */
export type Terms = Pick<Company, 'payment_days' | 'credit_limit' | 'usual_discount'>;

export const delayText = ({ payment_days: days }: Terms) =>
  days ? t('{count} day|{count} days', { count: days }) : t('Pays at once');
export const discountText = (terms: Terms) =>
  Number(terms.usual_discount) > 0 ? t('{percent}%', { percent: formatNumber(Number(terms.usual_discount), 2) }) : t('No discount');

/** The first word is the first name, as in the customer picker. fullName() puts them back together. */
export function splitName(name: string) {
  const [first_name = '', ...rest] = name.trim().split(/\s+/);
  return { first_name, last_name: rest.join(' ') };
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Finds "keita aminata" in "Aminata Keïta", and a phone number however it is spaced. */
export function matches(search: string, texts: Array<string | null | undefined>, phone?: string | null) {
  const digits = search.replace(/[\s.+()-]/g, '');
  if (/^\d{2,}$/.test(digits) && phone?.replace(/\D/g, '').includes(digits)) return true;
  const text = fold([...texts, phone].filter(Boolean).join(' '));
  return fold(search).split(/\s+/).every((word) => text.includes(word));
}

export const contactMatches = (contact: ContactWithCompany, search: string) =>
  matches(search, [fullName(contact), contact.companies?.name, contact.email], contact.phone);
export const companyMatches = (company: Company, search: string) =>
  matches(search, [company.name, company.website], company.phone);

/** One line of the lists of customers and companies. */
export interface CustomerRow {
  key: string;
  to: string;
  name: string;
  detail: string | null;
  owed: number;
  dueDate: string | null;
  /** Null for a customer who was deleted but still owes money. */
  terms: Terms | null;
  matches: (search: string) => boolean;
}

const STATUS_WORDS: Partial<Record<ContactWithCompany['status'], string>> = { inactive: 'Inactive', archived: 'Archived' };

const contactRow = (contact: ContactWithCompany, owed = 0, dueDate: string | null = null): CustomerRow => {
  const status = STATUS_WORDS[contact.status];
  return {
    key: contact.id,
    to: `/contacts/${contact.id}`,
    name: fullName(contact),
    detail: [contact.phone?.replace(/ /g, '\u00a0'), status && t(status)].filter(Boolean).join(', ') || null,
    owed,
    dueDate,
    terms: contact,
    matches: (search) => contactMatches(contact, search),
  };
};

const companyRow = (company: Company, owed = 0, dueDate: string | null = null): CustomerRow => ({
  key: company.id,
  to: `/companies/${company.id}`,
  name: company.name,
  detail: company.phone?.replace(/ /g, '\u00a0') ?? null,
  owed,
  dueDate,
  terms: company,
  matches: (search) => companyMatches(company, search),
});

/**
 * Whoever owes money first, in the order debts() gives (most urgent first), then everyone else by name,
 * with inactive and archived customers at the end. A company is listed when it owes money itself.
 */
export function customerRows(contacts: ContactWithCompany[], companies: Company[], debts: Debts): CustomerRow[] {
  const people = new Map(contacts.map((contact) => [contact.id, contact]));
  const businesses = new Map(companies.map((company) => [company.id, company]));
  const owing = debts.customers.map((debt): CustomerRow => {
    const owed = Number(debt.owed);
    const contact = people.get(debt.contact_id ?? '');
    if (contact) return contactRow(contact, owed, debt.due_date);
    const company = businesses.get(debt.company_id ?? '');
    if (company) return companyRow(company, owed, debt.due_date);
    const name = debt.name ?? t('No name');
    return {
      key: `deleted ${name}`,
      to: '/documents?filter=unpaid',
      name,
      detail: null,
      owed,
      dueDate: debt.due_date,
      terms: null,
      matches: (search) => matches(search, [name]),
    };
  });
  const listed = new Set(owing.map((row) => row.key));
  const rest = contacts.filter((contact) => !listed.has(contact.id));
  const quiet = (contact: ContactWithCompany) => contact.status in STATUS_WORDS;
  return [...owing, ...rest.filter((c) => !quiet(c)).map((c) => contactRow(c)), ...rest.filter(quiet).map((c) => contactRow(c))];
}

type Unpaid = Pick<ShopDocument, 'id' | 'owed' | 'due_date'>;

/** What a set of documents still brings in, and the earliest day it was due. */
export function debtOf<T extends Unpaid>(documents: T[]) {
  const unpaid = documents.filter((doc) => Number(doc.owed) > 0);
  const dates = unpaid.flatMap((doc) => doc.due_date ?? []).sort();
  return { unpaid, owed: unpaid.reduce((sum, doc) => sum + Number(doc.owed), 0), dueDate: dates[0] ?? null };
}

/** Every company with what its unpaid invoices add up to, its people's included. Most urgent first, then by name. */
export function companyRows(companies: Company[], unpaid: Array<Unpaid & Pick<ShopDocument, 'company_id'>>): CustomerRow[] {
  const byCompany = new Map<string | null, typeof unpaid>();
  for (const doc of unpaid) byCompany.set(doc.company_id, [...(byCompany.get(doc.company_id) ?? []), doc]);
  const rows = companies.map((company) => {
    const { owed, dueDate } = debtOf(byCompany.get(company.id) ?? []);
    return companyRow(company, owed, dueDate);
  });
  const owing = rows.filter((row) => row.owed > 0);
  owing.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || b.owed - a.owed);
  return [...owing, ...rows.filter((row) => row.owed === 0)];
}

export interface BoughtProduct {
  key: string;
  productId: string | null;
  name: string;
  quantity: number;
  /** The last price they paid for one, after the discount on that line. */
  lastPrice: number;
  lastDate: string;
}

/** What a customer bought, cancelled invoices left out. Expects the newest document first. Most bought first. */
export function purchases(documents: DocumentWithDetails[]) {
  const invoices = documents.filter((doc) => doc.type === 'invoice' && doc.status !== 'cancelled');
  const products = new Map<string, BoughtProduct>();
  for (const invoice of invoices) {
    for (const item of invoice.document_items) {
      const key = item.product_id ?? item.name;
      const known = products.get(key);
      if (known) known.quantity += Number(item.quantity);
      else {
        products.set(key, {
          key,
          productId: item.product_id,
          name: item.name,
          quantity: Number(item.quantity),
          lastPrice: Number(item.total) / Number(item.quantity),
          lastDate: invoice.created_at,
        });
      }
    }
  }
  return {
    total: invoices.reduce((sum, doc) => sum + Number(doc.total), 0),
    count: invoices.length,
    products: [...products.values()].sort((a, b) => b.quantity - a.quantity),
  };
}

/** Wrong address or deleted, rather than a connection that failed. */
export const isMissing = (error: unknown) => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return code === 'PGRST116' || code === '22P02' || message === 'Not found';
};

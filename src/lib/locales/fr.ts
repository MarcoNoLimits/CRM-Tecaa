import { common } from './fr/common';
import { errors } from './fr/errors';
import { demo } from './fr/demo';
import { dashboard } from './fr/dashboard';
import { till } from './fr/till';
import { products } from './fr/products';
import { importTexts } from './fr/import';
import { documents } from './fr/documents';
import { newDocument } from './fr/new-document';
import { pdf } from './fr/pdf';
import { customers } from './fr/customers';
import { leads } from './fr/leads';
import { restock } from './fr/restock';
import { reports } from './fr/reports';
import { settings } from './fr/settings';

/** One file per area. A text used on several screens goes in common.ts. */
export const areas = { common, errors, demo, dashboard, till, products, importTexts, documents, newDocument, pdf, customers, leads, restock, reports, settings };

/** French texts, keyed by the English one. A missing entry shows English. */
export const fr: Record<string, string> = Object.assign({}, ...Object.values(areas));

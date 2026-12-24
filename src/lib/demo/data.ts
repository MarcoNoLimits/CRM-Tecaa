import type {
  Activity,
  Company,
  Contact,
  DayClosing,
  Deal,
  Delivery,
  DeliveryItem,
  DocumentCharge,
  DocumentItem,
  Org,
  Payment,
  PaymentMethod,
  PipelineStage,
  Product,
  ProductImport,
  ProductImportRow,
  Profile,
  Reminder,
  Serial,
  ShopDocument,
  StockMovement,
  Supplier,
  Task,
} from '../../types/schema';
import { getLanguage, t } from '../i18n';
import { type Clock, checkProduct, localDay, NEW_PRODUCT, runShopFunction } from './shop';

// Fictional sample data. Names are invented, domains use the reserved .example
// ending and phone numbers are not dialable. Sales, deliveries and payments go through
// the same functions as a real shop's, so stock, debts and cash always add up.

export interface DemoData {
  profiles: Profile[];
  companies: Company[];
  contacts: Contact[];
  pipeline_stages: PipelineStage[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  orgs: Org[];
  suppliers: Supplier[];
  products: Product[];
  serials: Serial[];
  documents: ShopDocument[];
  document_items: DocumentItem[];
  document_charges: DocumentCharge[];
  payments: Payment[];
  reminders: Reminder[];
  stock_movements: StockMovement[];
  deliveries: Delivery[];
  delivery_items: DeliveryItem[];
  product_imports: ProductImport[];
  product_import_rows: ProductImportRow[];
  day_closings: DayClosing[];
}

export const DEMO_USER_ID = 'demo-profile-1';

const DAY = 24 * 60 * 60 * 1000;

/** From this contact on, people may buy for themselves; the first 24 of them may pay later. */
const FIRST_PRIVATE = 48;

const TEAM = ['Awa Diarra', 'Nadia Traoré', 'Seydou Sangaré', 'Fanta Koné'];

const COMPANIES: Array<[name: string, industry: string, size: string]> = [
  ['Restaurant Badala', 'Other', '11-50'],
  ['Hôtel Djoliba', 'Other', '51-200'],
  ['Kora Logistique', 'Logistics', '51-200'],
  ['Alimentation du Fleuve', 'Retail', '1-10'],
  ['Sahel Solaire', 'Technology', '11-50'],
  ['Clinique Bon Espoir', 'Healthcare', '51-200'],
  ['Textiles du Niger', 'Manufacturing', '201-1000'],
  ['Médina Numérique', 'SaaS', '11-50'],
  ['Banque Horizon', 'Finance', '1001-5000'],
  ['Kora Média', 'Media', '11-50'],
  ['Pharmacie Baobab', 'Healthcare', '1-10'],
  ['Pêcheries de Mopti', 'Manufacturing', '51-200'],
  ['Bamako Motos', 'Retail', '11-50'],
  ['Bâtir Mali', 'Real Estate', '201-1000'],
  ['École Les Étoiles', 'Education', '51-200'],
  ['Voyages Touareg', 'Other', '1-10'],
  ['Immobilière ACI', 'Real Estate', '11-50'],
  ['Eaux du Mandé', 'Technology', '51-200'],
  ['Sikasso Agro', 'Manufacturing', '51-200'],
  ['Studio Balafon', 'Media', '1-10'],
  ['Transports Kayes', 'Logistics', '51-200'],
  ['Assurances Savane', 'Finance', '201-1000'],
  ['Salle de sport Énergie', 'Healthcare', '1-10'],
  ['Fret Dakar Bamako', 'Logistics', '201-1000'],
  ['Éditions Griot', 'Media', '11-50'],
  ['Marbres de Koulikoro', 'Manufacturing', '51-200'],
  ['Mandé Conseil', 'Consulting', '11-50'],
  ['Cabinet dentaire Sourire', 'Healthcare', '1-10'],
  ['Énergie Harmattan', 'Technology', '51-200'],
  ['Marché Frais', 'Retail', '11-50'],
  ['Parc Artisanal', 'Real Estate', '51-200'],
  ['Crèche Les Baobabs', 'Education', '11-50'],
  ['Poteries de Ségou', 'Retail', '1-10'],
  ['Maquis Chez Tanti', 'Other', '1-10'],
  ['Campement Dogon', 'Other', '11-50'],
  ['Meubles Ébène', 'Retail', '11-50'],
  ['Teranga Télécom', 'Technology', '1001-5000'],
  ['Fret du Sahel', 'Logistics', '51-200'],
  ['Moringa Bien-être', 'Healthcare', '1-10'],
  ['Boulangerie Moderne', 'Retail', '11-50'],
  ['Outillage du Port', 'Manufacturing', '51-200'],
  ['Azalaï Paiements', 'Finance', '51-200'],
  ['Couture Nyeleni', 'Retail', '1-10'],
  ['Laiterie de Kati', 'Manufacturing', '51-200'],
  ['Optique Claire', 'Healthcare', '1-10'],
  ['Architectes de Djenné', 'Consulting', '11-50'],
  ['Fêtes et Cérémonies', 'Media', '1-10'],
  ['Hydro Sélingué', 'Technology', '51-200'],
];

const FIRST = [
  'Aminata', 'Moussa', 'Fatoumata', 'Ibrahim', 'Mariam', 'Seydou', 'Awa', 'Oumar', 'Kadiatou', 'Adama',
  'Rokia', 'Boubacar', 'Assétou', 'Cheick', 'Fanta', 'Modibo', 'Djénéba', 'Salif', 'Oumou', 'Yacouba',
  'Safiatou', 'Bakary', 'Nana', 'Hamidou', 'Bintou', 'Lassina', 'Salimata', 'Sékou', 'Ramata', 'Mamadou',
  'Hawa', 'Drissa', 'Coumba', 'Amadou', 'Ténin', 'Souleymane', 'Maïmouna', 'Abdoulaye', 'Korotoumou', 'Issa',
];
const LAST = [
  'Diallo', 'Keïta', 'Coulibaly', 'Touré', 'Sidibé', 'Konaté', 'Diarra', 'Sangaré', 'Cissé', 'Maïga',
  'Dembélé', 'Kouyaté', 'Sissoko', 'Camara', 'Traoré', 'Koné', 'Ba', 'Doumbia', 'Fofana', 'Sacko',
  'Samaké', 'Togola', 'Ouattara', 'Bagayoko', 'Haïdara', 'Sow', 'Niaré', 'Dicko',
];

interface SampleProduct {
  name: string;
  category: string;
  price: number;
  cost: number;
  /** How often it sells. 0 is never sold at random. */
  weight?: number;
  unit?: string;
  /** Ends the month with only this many left. */
  left?: number;
  serials?: boolean;
}

/** What the demo shop sells, in FCFA. */
const PRODUCTS: SampleProduct[] = [
  { name: 'Rice 25 kg', category: 'Food', price: 14500, cost: 12600, weight: 9, unit: 'bag' },
  { name: 'Basmati rice 5 kg', category: 'Food', price: 5900, cost: 4900, weight: 3, unit: 'bag' },
  { name: 'Cooking oil 5 L', category: 'Food', price: 6500, cost: 5400, weight: 7, unit: 'can' },
  { name: 'Cooking oil 1 L', category: 'Food', price: 1400, cost: 1150, weight: 4, unit: 'bottle' },
  { name: 'Sugar 1 kg', category: 'Food', price: 650, cost: 540, weight: 6, left: 6 },
  { name: 'Milk powder 400 g', category: 'Food', price: 2750, cost: 2250, weight: 5, left: 4 },
  { name: 'Green tea 250 g', category: 'Food', price: 1100, cost: 820, weight: 6 },
  { name: 'Tomato paste 400 g', category: 'Food', price: 600, cost: 430, weight: 4 },
  { name: 'Spaghetti 500 g', category: 'Food', price: 450, cost: 330, weight: 4 },
  { name: 'Flour 1 kg', category: 'Food', price: 600, cost: 470, weight: 3 },
  { name: 'Instant coffee 50 g', category: 'Food', price: 1200, cost: 900, weight: 3 },
  { name: 'Sardines', category: 'Food', price: 500, cost: 360, weight: 4 },
  { name: 'Mineral water 1.5 L', category: 'Drinks', price: 500, cost: 320, weight: 4 },
  { name: 'Mineral water, pack of 6', category: 'Drinks', price: 2700, cost: 1900, weight: 3 },
  { name: 'Orange juice 1 L', category: 'Drinks', price: 1000, cost: 740, weight: 2 },
  { name: 'Ginger juice 50 cl', category: 'Drinks', price: 500, cost: 280, weight: 2 },
  { name: 'Hibiscus juice 50 cl', category: 'Drinks', price: 500, cost: 260, weight: 2 },
  { name: 'Laundry soap 400 g', category: 'Home', price: 500, cost: 360, weight: 6 },
  { name: 'Washing powder 1 kg', category: 'Home', price: 1500, cost: 1150, weight: 3 },
  { name: 'Bleach 1 L', category: 'Home', price: 800, cost: 560, weight: 2 },
  { name: 'Toilet paper, pack of 4', category: 'Home', price: 1000, cost: 720, weight: 2 },
  { name: 'Plastic bucket 15 L', category: 'Home', price: 1750, cost: 1200 },
  { name: 'Broom', category: 'Home', price: 1000, cost: 600 },
  { name: 'LED bulb 9 W', category: 'Home', price: 1000, cost: 600, weight: 3, left: 0 },
  { name: 'AA batteries ×4', category: 'Home', price: 750, cost: 480, weight: 3 },
  { name: 'Toothpaste', category: 'Care', price: 750, cost: 520, weight: 2 },
  { name: 'Shampoo 400 ml', category: 'Care', price: 1800, cost: 1300 },
  { name: 'Body lotion 500 ml', category: 'Care', price: 2500, cost: 1800 },
  { name: 'Baby diapers, pack of 30', category: 'Care', price: 5500, cost: 4500, weight: 2, left: 2 },
  { name: 'Extension lead, 4 sockets', category: 'Electrical', price: 3500, cost: 2300 },
  { name: 'Phone charger USB-C', category: 'Electrical', price: 3000, cost: 1700 },
  { name: 'Earphones', category: 'Electrical', price: 2500, cost: 1300 },
  { name: 'Table fan', category: 'Electrical', price: 18500, cost: 14000 },
  { name: 'Rechargeable lamp', category: 'Electrical', price: 7500, cost: 5200 },
  { name: '4G phone 64 GB', category: 'Electrical', price: 68000, cost: 55000, weight: 0, serials: true },
  { name: '14-inch laptop', category: 'Electrical', price: 245000, cost: 205000, weight: 0, serials: true },
  { name: 'Exercise book 96 pages', category: 'School', price: 300, cost: 180, weight: 3 },
  { name: 'Ballpoint pens, pack of 10', category: 'School', price: 1000, cost: 600, weight: 2 },
  { name: 'School bag', category: 'School', price: 9000, cost: 6000 },
  { name: 'Calculator', category: 'School', price: 3500, cost: 2200 },
];

const SUPPLIERS: Array<[name: string, categories: string[]]> = [
  ['Grossiste du Marché Rose', ['Food']],
  ['Boissons du Mali', ['Drinks']],
  ['Dépôt Hamdallaye', ['Home', 'Care']],
  ['Électro Import', ['Electrical']],
  ['Papeterie Centrale', ['School']],
];

/** What leads ask for: products by number in the list above, and how many. */
const REQUESTS: Array<[product: number, quantities: number[]]> = [
  [0, [5, 10, 20]],
  [2, [10, 20, 30]],
  [6, [50, 100]],
  [13, [20, 40]],
  [17, [100, 200]],
  [29, [10, 20]],
  [32, [4, 6, 10]],
  [33, [10, 15]],
  [36, [200, 400]],
  [38, [15, 30]],
];

const STAGES: Array<[name: string, color: string, probability: number, count: number, outcome: PipelineStage['outcome']]> = [
  ['New', '#7d40c8', 10, 26, 'open'],
  ['Talking', '#7d40c8', 30, 24, 'open'],
  ['Quote sent', '#7d40c8', 60, 24, 'open'],
  ['Won', '#00791b', 100, 24, 'won'],
  ['Lost', '#767676', 0, 12, 'lost'],
];

const SUBJECTS: Record<Activity['type'], Array<[subject: string, description: string]>> = {
  call: [
    ['First call', 'Went through what they need and when.'],
    ['Follow-up call on the proposal', 'They like the scope and want a clearer delivery date.'],
    ['Pricing call', 'Asked whether payment can be split in two parts.'],
    ['Check-in call', 'Happy with the last order. Will buy again next month.'],
    ['Missed call, left a message', 'Try again in the morning.'],
  ],
  email: [
    ['Sent quote and price list', 'Included three options and delivery.'],
    ['Sent photos of the products', 'They asked for two more colours.'],
    ['Sent contract for signature', 'Waiting for the finance director.'],
    ['Answered questions', 'Warranty, delivery and payment.'],
    ['Introduction email', 'Referred by an existing client.'],
  ],
  meeting: [
    ['Visit to the shop', 'They looked at the models on display.'],
    ['Order meeting', 'Agreed on quantities and delivery dates.'],
    ['On-site visit', 'Measured the rooms for the installation.'],
    ['Contract review', 'Two small changes to the payment terms.'],
    ['Yearly review', 'Discussed what they will need next year.'],
  ],
  note: [
    ['Budget approved', 'Confirmed by the director. Wants to start next month.'],
    ['Prefers WhatsApp to email', 'Usually answers in the afternoon.'],
    ['Comparing us with one competitor', 'Price is close. Support will decide it.'],
    ['New decision maker', 'Operations manager now owns this project.'],
    ['Second address', 'Half of the order goes to the other office.'],
  ],
};

const PLANNED: Array<[type: Activity['type'], subject: string, description: string]> = [
  ['meeting', 'Show the products', 'Bring the samples.'],
  ['meeting', 'Contract meeting', 'Final questions before signing.'],
  ['meeting', 'Site visit', 'Measure before the installation.'],
  ['call', 'Follow-up call', 'Confirm the start date.'],
  ['call', 'Pricing call', 'Go through the three options.'],
  ['email', 'Send updated quote', 'Add the delivery cost.'],
];

const TASKS: Array<[title: string, description: string]> = [
  ['Send the new quote', 'Include payment in two parts.'],
  ['Plan the delivery', 'Offer two time slots.'],
  ['Prepare contract', 'Use the standard template.'],
  ['Call back about pricing', 'They asked for a call after lunch.'],
  ['Send the invoice', 'First half of the order.'],
  ['Check the stock', 'Before confirming the order.'],
  ['Check in after delivery', 'Ask for a short testimonial.'],
  ['Confirm the driver', 'Delivery in the morning.'],
  ['Update contact details', 'New phone number and job title.'],
  ['Prepare the order', 'Pack and label.'],
  ['Review contract changes', 'Payment terms only.'],
  ['Ask for a referral', 'Client is very happy with the result.'],
];

/** Small seeded generator, so every visitor sees the same starting data. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/** The 13th digit of a barcode, without which a scanner refuses the label. */
const withCheckDigit = (code: string) => {
  const sum = [...code].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return code + ((10 - (sum % 10)) % 10);
};

export function createDemoData(now = Date.now()): DemoData {
  const random = createRandom(2026);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  /** ISO date a number of days from now (negative is past), during working hours. */
  const at = (days: number) => {
    const date = new Date(now + days * DAY);
    date.setHours(int(8, 17), pick([0, 15, 30, 45]), 0, 0);
    return date.toISOString();
  };
  const past = (min: number, max: number) => at(-int(min, max));

  const profiles: Profile[] = TEAM.map((full_name, i) => ({
    id: `demo-profile-${i + 1}`,
    full_name,
    avatar_url: null,
    role: i === 0 ? 'admin' : i === 1 ? 'manager' : 'member',
    created_at: at(-400),
    updated_at: at(-400),
  }));
  const owner = () => pick(profiles).id;

  const phone = () => `+000 ${int(10, 99)} ${int(10, 99)} ${int(10, 99)} ${int(10, 99)}`;

  const companies: Company[] = COMPANIES.map(([name, industry, size], i) => {
    const created = past(20, 380);
    const domain = `${slug(name)}.example`;
    return {
      id: `demo-company-${i + 1}`,
      name,
      domain,
      industry,
      size,
      website: `https://${domain}`,
      owner_id: owner(),
      phone: phone(),
      payment_days: i % 3 === 0 ? 30 : null,
      credit_limit: i % 3 === 0 ? 1_000_000 : null,
      usual_discount: i % 6 === 0 ? 5 : 0,
      created_at: created,
      updated_at: created,
    };
  });

  const contacts: Contact[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 240; i++) {
    // The first ones buy for a company; most of the others buy for themselves.
    const company = i < companies.length ? companies[i] : random() < 0.25 ? pick(companies) : null;
    const pays = i >= FIRST_PRIVATE && i < FIRST_PRIVATE + 24;
    let first = pick(FIRST);
    let last = pick(LAST);
    while (usedNames.has(`${first} ${last}`)) {
      first = pick(FIRST);
      last = pick(LAST);
    }
    usedNames.add(`${first} ${last}`);
    const created = past(1, 360);
    const roll = random();
    contacts.push({
      id: `demo-contact-${i + 1}`,
      first_name: first,
      last_name: last,
      email: `${slug(first)}.${slug(last)}@${company?.domain ?? 'courriel.example'}`,
      phone: phone(),
      company_id: company?.id ?? null,
      status: pays || roll < 0.6 ? 'active' : roll < 0.86 ? 'lead' : roll < 0.96 ? 'inactive' : 'archived',
      owner_id: owner(),
      payment_days: pays ? pick([7, 15, 30]) : null,
      credit_limit: pays ? pick([100_000, 150_000, 200_000]) : null,
      usual_discount: pays && i % 4 === 0 ? 5 : 0,
      created_at: created,
      updated_at: created,
    });
  }

  const pipeline_stages: PipelineStage[] = STAGES.map(([name, color, probability, , outcome], i) => ({
    id: `demo-stage-${i + 1}`,
    name: t(name),
    color,
    position: i,
    probability,
    outcome,
    created_at: at(-400),
    updated_at: at(-400),
  }));

  const deals: Deal[] = [];
  const requests = new Map<string, [product: number, quantity: number]>();
  STAGES.forEach(([, , , count, status], stageIndex) => {
    for (let i = 0; i < count; i++) {
      const contact = pick(contacts);
      const [product, quantities] = pick(REQUESTS);
      const quantity = pick(quantities);
      const created = status === 'open' ? past(1, 75) : past(40, 300);
      const id = `demo-deal-${deals.length + 1}`;
      requests.set(id, [product, quantity]);
      deals.push({
        id,
        title: `${t(PRODUCTS[product].name)} ×\u00a0${quantity}`,
        value: PRODUCTS[product].price * quantity,
        stage_id: pipeline_stages[stageIndex].id,
        contact_id: contact.id,
        company_id: contact.company_id,
        owner_id: owner(),
        status,
        close_date: status === 'open' ? at(int(3, 90)) : past(1, 39),
        created_at: created,
        updated_at: created,
      });
    }
  });

  const types: Activity['type'][] = ['call', 'call', 'email', 'email', 'meeting', 'note'];
  const activities: Activity[] = [];
  for (let i = 0; i < 420; i++) {
    const deal = random() < 0.6 ? pick(deals) : null;
    const contact = deal ? contacts.find((c) => c.id === deal.contact_id) : pick(contacts);
    const upcoming = i < 45;
    const planned = pick(PLANNED);
    const type = upcoming ? planned[0] : pick(types);
    const [subject, description] = upcoming ? [planned[1], planned[2]] : pick(SUBJECTS[type]);
    const created = upcoming ? past(0, 6) : past(0, 180);
    const due = upcoming ? at(i < 6 ? 0 : int(1, 21)) : type === 'note' ? null : created;
    const by = owner();
    activities.push({
      id: `demo-activity-${i + 1}`,
      type,
      subject: t(subject),
      description: t(description),
      contact_id: contact?.id ?? null,
      company_id: contact?.company_id ?? null,
      deal_id: deal?.id ?? null,
      owner_id: by,
      due_date: due,
      completed_at: upcoming ? null : created,
      created_by: by,
      created_at: created,
      updated_at: created,
    });
  }

  const tasks: Task[] = [];
  for (let i = 0; i < 140; i++) {
    const deal = random() < 0.7 ? pick(deals) : null;
    const contact = deal ? contacts.find((c) => c.id === deal.contact_id) : pick(contacts);
    const [title, description] = pick(TASKS);
    const roll = random();
    const status: Task['status'] = roll < 0.42 ? 'todo' : roll < 0.62 ? 'in_progress' : 'done';
    const created = past(1, 45);
    tasks.push({
      id: `demo-task-${i + 1}`,
      title: contact ? `${t(title)}${getLanguage() === 'fr' ? '\u00a0:' : ':'} ${contact.first_name} ${contact.last_name}` : t(title),
      description: t(description),
      status,
      priority: pick<Task['priority']>(['urgent', 'high', 'high', 'medium', 'medium', 'medium', 'low']),
      assignee_id: owner(),
      due_date: status === 'done' ? past(1, 30) : random() < 0.12 ? past(1, 6) : at(int(0, 28)),
      contact_id: contact?.id ?? null,
      company_id: contact?.company_id ?? null,
      deal_id: deal?.id ?? null,
      created_by: owner(),
      created_at: created,
      updated_at: created,
    });
  }

  // ── Shop ────────────────────────────────────────────────────────────────
  const orgs: Org[] = [
    {
      id: 'demo-org',
      name: 'Djigui Commerce',
      currency: 'XOF',
      phone: '+000 20 00 00 00',
      address: 'Hamdallaye ACI, Bamako',
      tax_id: null,
      tax_rate: 18,
      receipt_note: null,
    },
  ];
  const suppliers: Supplier[] = SUPPLIERS.map(([name], i) => ({
    id: `demo-supplier-${i + 1}`,
    name,
    phone: phone(),
    created_at: at(-200),
  }));
  const data: DemoData = {
    profiles, companies, contacts, pipeline_stages, deals, activities, tasks, orgs, suppliers,
    products: [], serials: [], documents: [], document_items: [], document_charges: [], payments: [], reminders: [], stock_movements: [],
    deliveries: [], delivery_items: [], product_imports: [], product_import_rows: [], day_closings: [],
  };
  PRODUCTS.forEach((sample, i) => {
    data.products.push(
      checkProduct(data, {
        ...NEW_PRODUCT,
        id: `demo-product-${i + 1}`,
        name: t(sample.name),
        category: t(sample.category),
        // 200-299 is the range shops use for their own labels, so no real product has these codes.
        barcode: withCheckDigit(`20000000${String(i + 1).padStart(4, '0')}`),
        price: sample.price,
        cost: sample.cost,
        low_stock: sample.serials ? 1 : sample.left === 6 ? 10 : 5,
        unit: sample.unit ? t(sample.unit) : null,
        supplier_id: suppliers[SUPPLIERS.findIndex(([, categories]) => categories.includes(sample.category))].id,
        has_serials: Boolean(sample.serials),
        created_at: at(-200),
        updated_at: at(-200),
      }),
    );
  });

  let ids = 0;
  const clock: Clock = { now: new Date(now), id: () => `demo-${++ids}` };
  const run = (when: number, name: string, args: Record<string, unknown>) => {
    clock.now = new Date(when);
    return runShopFunction(data, name, args, clock);
  };
  const product = (index: number) => data.products[index];
  const line = (index: number, quantity: number, extra: object = {}) => ({
    product_id: product(index).id,
    name: product(index).name,
    quantity,
    unit_price: product(index).price,
    ...extra,
  });
  const deliver = (when: number, wanted: Array<[index: number, quantity: number, serials?: string[]]>, paid = true) => {
    for (const supplier of suppliers) {
      const items = wanted.filter(([index]) => product(index).supplier_id === supplier.id);
      if (items.length === 0) continue;
      run(when, 'receive_delivery', {
        p_supplier: supplier.id,
        p_supplier_invoice: String(int(1000, 9999)),
        p_paid: paid,
        p_items: items.map(([index, quantity, serials]) => ({ product_id: product(index).id, quantity, unit_cost: product(index).cost, serials })),
      });
    }
  };
  const customer = (contact: Contact) => ({ p_contact: contact.id, p_company: contact.company_id });
  const serial = (index: number, n: number) => `${index === 34 ? 'TEL' : 'ORD'}-26-${String(n).padStart(4, '0')}`;

  const methods: PaymentMethod[] = ['cash', 'cash', 'cash', 'cash', 'orange_money', 'orange_money', 'wave', 'moov_money', 'card'];
  const often = PRODUCTS.flatMap(({ weight = 1 }, index) => Array<number>(weight).fill(index));
  const quoted = deals.filter((deal) => deal.stage_id === pipeline_stages[2].id);
  const won = deals.filter((deal) => deal.status === 'won');
  const private_ = contacts.slice(FIRST_PRIVATE, FIRST_PRIVATE + 24).filter((contact) => !contact.company_id);
  /** Sales paid later: days ago, days to pay, and how many days after the sale it was paid (never: still owed). */
  const CREDIT: Array<[back: number, days: number, paidAfter?: number]> = [
    [28, 15], [26, 7, 6], [24, 30], [23, 15], [21, 15, 12], [18, 7, 9], [14, 15], [10, 7], [8, 7, 4], [5, 15], [3, 30], [2, 7],
  ];
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const midnight = (back: number) => {
    const date = new Date(start);
    date.setDate(date.getDate() - back);
    return date.getTime();
  };
  const HOUR = 60 * 60 * 1000;
  const later: Array<{ back: number; action: (when: number) => void }> = [];

  for (let back = 30; back >= 0; back--) {
    const opening = midnight(back) + 8 * HOUR;
    const closing = back > 0 ? opening + 11 * HOUR : Math.min(now, opening + 11 * HOUR);
    // Before opening time today, the morning's sales are placed just after midnight.
    const from = closing > opening ? opening : midnight(back);
    const span = Math.max(60_000, (back === 0 ? now : closing) - from);
    // The day is planned first, then played in the order of the clock, like a real one.
    const plan: Array<{ when: number; action: () => void }> = [];
    const at = (when: number, action: () => void) => plan.push({ when, action });

    if (back === 30) {
      deliver(from - 2 * HOUR, PRODUCTS.flatMap(({ serials, left }, i) => (serials ? [] : [[i, left === undefined ? int(40, 90) : 50] as [number, number]])));
    } else if (back > 0) {
      const low = PRODUCTS.flatMap(({ serials, left }, i) =>
        serials || left !== undefined || product(i).stock >= 20 ? [] : [[i, int(4, 9) * 10] as [number, number]],
      );
      deliver(from - 30 * 60_000, low, back % 7 !== 3);
    }
    if (back === 20) deliver(from - 20 * 60_000, [34, 35].map((i) => [i, 5, [1, 2, 3, 4, 5].map((n) => serial(i, n))]));
    for (const { action } of later.filter((item) => item.back === back)) action(from + 60_000);

    const sales = back === 0 ? 9 : new Date(opening).getDay() === 0 ? 6 : int(10, 17);
    for (let i = 0; i < sales; i++) {
      const when = from + Math.floor((span * (i + 1)) / (sales + 2));
      at(when, () => {
      const wanted = new Map<number, number>();
      for (let n = int(1, 4); n > 0; n--) {
        const index = pick(often);
        // Products that must end the month low are left alone on the last days.
        const free = product(index).stock - (PRODUCTS[index].left ?? 0);
        const quantity = Math.min(product(index).price > 5000 ? int(1, 2) : int(1, 4), free);
        if (quantity > 0 && (back > 1 || PRODUCTS[index].left === undefined)) wanted.set(index, quantity);
      }
      if (wanted.size === 0) wanted.set(0, 1);
      const items = [...wanted].map(([index, quantity]) => line(index, quantity));
      const total = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
      run(when, 'create_document', {
        p_type: 'invoice',
        p_items: items,
        p_paid: total,
        p_method: pick(methods),
        ...(random() < 0.3 ? customer(pick(contacts)) : {}),
      });
      });
    }

    for (const [n, [, days, paidAfter]] of CREDIT.entries()) {
      if (CREDIT[n][0] !== back) continue;
      at(from + span * 0.4, () => {
      const person = private_[n % private_.length];
      const items = [line(0, int(1, 2)), line(2, 1), ...(n % 2 ? [line(6, 3)] : [])];
      const total = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
      const paid = n % 4 === 0 ? 10_000 : 0;
      const id = run(from + span * 0.4, 'create_document', {
        p_type: 'invoice',
        p_items: items,
        p_paid: paid,
        p_method: paid ? 'cash' : null,
        p_due_date: localDay(new Date(midnight(back - days) + 12 * HOUR)),
        ...customer(person),
      });
      if (paidAfter !== undefined) {
        later.push({ back: back - paidAfter, action: (when) => run(when, 'add_payment', { p_document: id, p_method: 'orange_money', p_amount: total - paid }) });
      } else if (back > days) {
        later.push({ back: Math.max(1, back - days - 1), action: (when) => run(when, 'log_reminder', { p_documents: [id] }) });
      }
      });
    }

    // Bigger orders from leads: a quote, then for the ones that were won an invoice and a delivery.
    if (back > 0) {
      const sold = back % 2 === 0;
      const deal = (sold ? won : quoted)[Math.floor(back / 2) % quoted.length];
      const contact = contacts.find((c) => c.id === deal.contact_id) as Contact;
      const [index, quantity] = requests.get(deal.id) as [number, number];
      const order = { p_items: [line(index, quantity)], p_deal: deal.id, p_discount: quantity >= 20 ? 5 : 0, p_discount_unit: 'percent', ...customer(contact) };
      const when = from + span * 0.7;
      at(when, () => {
      const quote = run(when, 'create_document', {
        ...order,
        p_type: back % 5 === 0 ? 'proforma' : 'quote',
        p_due_date: localDay(new Date(when + 15 * DAY)),
      });
      if (sold) {
        deliver(when + 20_000, [[index, quantity]]);
        const total = data.documents[data.documents.length - 1].total;
        const credit = back % 10 === 4;
        const invoice = run(when + 40_000, 'create_document', {
          ...order,
          p_type: 'invoice',
          p_source: quote,
          p_due_date: localDay(new Date(when + 30 * DAY)),
          p_paid: credit ? Math.floor(total / 2000) * 1000 : total,
          p_method: 'transfer',
        });
        if (back % 6 === 0) {
          run(when + 60_000, 'create_document', {
            ...order,
            p_type: back % 12 === 0 ? 'transport_note' : 'delivery_note',
            p_source: invoice,
            p_deliver_to: 'Badalabougou, Bamako',
            ...(back % 12 === 0 ? { p_vehicle: 'BA 0000 MD', p_route: 'Hamdallaye, Badalabougou' } : {}),
          });
        }
      }
      });
    }

    // Delivered three times to the same restaurant, to charge on one invoice.
    if ([6, 4, 2].includes(back)) {
      at(from + span * 0.5, () => run(from + span * 0.5, 'create_document', {
        p_type: 'delivery_note',
        p_items: [line(0, 2), line(2, 3)],
        p_deliver_to: 'Badalabougou, Bamako',
        ...customer(contacts[0]),
      }));
    }
    if ([7, 3, 1].includes(back)) {
      at(from + span * 0.6, () => run(from + span * 0.6, 'create_document', { p_type: 'order', p_items: [line(13, 10), line(0, 4)], p_deliver_to: 'Kalaban Coura, Bamako', ...customer(contacts[back]) }));
    }
    if (back === 12 || back === 4) {
      const index = back === 12 ? 34 : 35;
      at(from + span * 0.3, () => run(from + span * 0.3, 'create_document', {
        p_type: 'invoice',
        p_items: [line(index, 1, { serials: [serial(index, 1)] })],
        p_paid: product(index).price,
        p_method: 'orange_money',
        ...customer(contacts[back + 10]),
      }));
    }
    if (back === 9 || back === 1) {
      const when = from + span * 0.85;
      at(when, () => {
      const last = data.documents
        .filter((doc) => doc.type === 'invoice' && doc.status === 'issued' && doc.owed === 0 && !doc.source_id)
        .pop();
      run(when, 'cancel_invoice', { p_document: last?.id, p_reason: t('The customer changed their mind') });
      });
    }
    if (back === 11) at(from + span * 0.2, () => run(from + span * 0.2, 'adjust_stock', { p_product: product(9).id, p_change: -2, p_reason: 'removal', p_note: t('Bags torn') }));
    if (back === 8) at(from + span * 0.2, () => run(from + span * 0.2, 'count_stock', { p_product: product(0).id, p_counted: product(0).stock - 1, p_note: t('Monthly count') }));

    if (back === 1) {
      // Whatever is above the planned quantity leaves in one last sale; anything below arrives.
      at(from + span * 0.95, () => {
      const extra: ReturnType<typeof line>[] = [];
      PRODUCTS.forEach(({ left }, i) => {
        if (left === undefined) return;
        if (product(i).stock > left) extra.push(line(i, product(i).stock - left));
        else if (product(i).stock < left) run(from + span * 0.95, 'adjust_stock', { p_product: product(i).id, p_change: left - product(i).stock, p_reason: 'restock' });
      });
      if (extra.length > 0) {
        run(from + span * 0.96, 'create_document', { p_type: 'invoice', p_items: extra, p_paid: extra.reduce((sum, item) => sum + item.quantity * item.unit_price, 0), p_method: 'orange_money' });
      }
      });
    }

    for (const { action } of plan.sort((a, b) => a.when - b.when)) action();

    if (back > 0) {
      const p_day = localDay(new Date(opening));
      const { cash_sales, last_counted } = run(closing, 'cash_day', { p_day }) as { cash_sales: number; last_counted: number | null };
      const p_opening = last_counted ?? 25_000;
      const p_taken_out = Math.max(0, Math.floor((p_opening + cash_sales - 25_000) / 5000) * 5000);
      const wrong = back % 9 === 2 ? -500 : back % 11 === 5 ? 250 : 0;
      run(closing, 'close_day', { p_day, p_opening, p_taken_out, p_counted: p_opening + cash_sales - p_taken_out + wrong });
    }
  }
  return data;
}

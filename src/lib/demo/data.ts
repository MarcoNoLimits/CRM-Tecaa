import type {
  Activity,
  Company,
  Contact,
  Deal,
  DocumentItem,
  Org,
  Payment,
  PaymentMethod,
  PipelineStage,
  Product,
  Profile,
  ShopDocument,
  StockMovement,
  Task,
} from '../../types/schema';
import { t } from '../i18n';

// Fictional sample data. Names are invented, domains use the reserved .example
// ending and phone numbers are not dialable.

export interface DemoData {
  profiles: Profile[];
  companies: Company[];
  contacts: Contact[];
  pipeline_stages: PipelineStage[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  orgs: Org[];
  products: Product[];
  documents: ShopDocument[];
  document_items: DocumentItem[];
  payments: Payment[];
  stock_movements: StockMovement[];
}

export const DEMO_USER_ID = 'demo-profile-1';

const DAY = 24 * 60 * 60 * 1000;

const TEAM = ['Awa Diarra', 'Nadia Traoré', 'Paulo Domingos', 'Inês Cardoso'];

const COMPANIES: Array<[name: string, industry: string, size: string]> = [
  ['Baía Azul Hotels', 'Other', '51-200'],
  ['Kianda Logistics', 'Logistics', '201-1000'],
  ['Djoliba Foods', 'Manufacturing', '51-200'],
  ['Sahel Solar Works', 'Technology', '11-50'],
  ['Clínica Boa Esperança', 'Healthcare', '51-200'],
  ['Mussulo Resorts Group', 'Other', '201-1000'],
  ['Niger Bend Textiles', 'Manufacturing', '201-1000'],
  ['Palanca Digital', 'SaaS', '11-50'],
  ['Banco Horizonte Sul', 'Finance', '1001-5000'],
  ['Kora Media House', 'Media', '11-50'],
  ['Welwitschia Pharma', 'Healthcare', '201-1000'],
  ['Atlântico Fisheries', 'Manufacturing', '51-200'],
  ['Bamako Motors', 'Retail', '51-200'],
  ['Zambeze Construction', 'Real Estate', '201-1000'],
  ['Imbondeiro Academy', 'Education', '51-200'],
  ['Tuareg Trails Travel', 'Other', '1-10'],
  ['Luanda Bay Realty', 'Real Estate', '11-50'],
  ['Cuanza Water Systems', 'Technology', '51-200'],
  ['Sikasso Agro', 'Manufacturing', '51-200'],
  ['Marimba Studios', 'Media', '1-10'],
  ['Ondjiva Freight', 'Logistics', '51-200'],
  ['Savane Insurance', 'Finance', '201-1000'],
  ['Kilamba Fitness', 'Healthcare', '11-50'],
  ['Porto Novo Shipping', 'Logistics', '1001-5000'],
  ['Griot Publishing', 'Media', '11-50'],
  ['Namibe Marble', 'Manufacturing', '51-200'],
  ['Mandé Consulting', 'Consulting', '11-50'],
  ['Vista Mar Dental', 'Healthcare', '1-10'],
  ['Harmattan Energy', 'Technology', '201-1000'],
  ['Mercado Fresco', 'Retail', '201-1000'],
  ['Talatona Tech Park', 'Real Estate', '51-200'],
  ['Baobab Learning', 'Education', '11-50'],
  ['Ségou Ceramics', 'Retail', '1-10'],
  ['Cabinda Offshore Services', 'Consulting', '1001-5000'],
  ['Okavango Safaris', 'Other', '11-50'],
  ['Ébano Furniture', 'Retail', '11-50'],
  ['Teranga Telecom', 'Technology', '5000+'],
  ['Benguela Rail Freight', 'Logistics', '1001-5000'],
  ['Moringa Wellness', 'Healthcare', '1-10'],
  ['Kissama Eco Lodge', 'Other', '11-50'],
  ['Lobito Port Tools', 'Manufacturing', '51-200'],
  ['Azalaï Payments', 'Finance', '51-200'],
  ['Nzinga Fashion', 'Retail', '11-50'],
  ['Huíla Dairy', 'Manufacturing', '201-1000'],
  ['Prisma Óptica', 'Healthcare', '11-50'],
  ['Djenné Architects', 'Consulting', '11-50'],
  ['Semba Events', 'Media', '1-10'],
  ['Kalandula Hydro', 'Technology', '51-200'],
];

const FIRST = [
  'Aminata', 'Carlos', 'Fatoumata', 'João', 'Mariana', 'Ibrahim', 'Teresa', 'Moussa', 'Beatriz', 'Oumar',
  'Helena', 'Sékou', 'Cláudia', 'Adama', 'Miguel', 'Kadiatou', 'Rui', 'Awa', 'Sofia', 'Boubacar',
  'Luísa', 'Cheick', 'Ana', 'Modibo', 'Isabel', 'Salif', 'Domingas', 'Yacouba', 'Vera', 'Bakary',
  'Joana', 'Hamidou', 'Paula', 'Lassina', 'Edson', 'Rokia', 'Nelson', 'Mariam', 'Tiago', 'Assétou',
];
const LAST = [
  'Diallo', 'Fernandes', 'Keïta', 'dos Santos', 'Coulibaly', 'Neto', 'Touré', 'Silva', 'Sidibé', 'Lopes',
  'Konaté', 'Manuel', 'Diarra', 'Pereira', 'Sangaré', 'António', 'Cissé', 'Gomes', 'Maïga', 'Baptista',
  'Dembélé', 'Teixeira', 'Kouyaté', 'Francisco', 'Sissoko', 'Mendes', 'Camara', 'Almeida',
];

/** What leads are asking for, with a price range in FCFA. */
const REQUESTS: Array<[title: string, min: number, max: number]> = [
  ['Office furniture', 450_000, 4_500_000],
  ['Laptops', 900_000, 9_000_000],
  ['Air conditioners', 600_000, 5_000_000],
  ['Solar kit', 1_200_000, 12_000_000],
  ['School supplies', 150_000, 2_500_000],
  ['Generator', 800_000, 7_500_000],
  ['Kitchen equipment', 500_000, 6_000_000],
  ['Staff uniforms', 200_000, 1_800_000],
  ['Cleaning supplies, monthly', 90_000, 700_000],
  ['Water and drinks, monthly', 60_000, 500_000],
];

/** What the demo shop sells, in FCFA. */
const PRODUCTS: Array<[name: string, category: string, price: number, cost: number]> = [
  ['Rice 5 kg', 'Groceries', 3500, 2900],
  ['Rice 25 kg', 'Groceries', 15000, 13000],
  ['Sugar 1 kg', 'Groceries', 700, 560],
  ['Cooking oil 1 L', 'Groceries', 1300, 1050],
  ['Cooking oil 5 L', 'Groceries', 6000, 5000],
  ['Powdered milk 400 g', 'Groceries', 2500, 2050],
  ['Tomato paste 400 g', 'Groceries', 600, 430],
  ['Spaghetti 500 g', 'Groceries', 450, 330],
  ['Flour 1 kg', 'Groceries', 600, 470],
  ['Green tea 250 g', 'Groceries', 900, 680],
  ['Instant coffee 50 g', 'Groceries', 1200, 900],
  ['Sardines', 'Groceries', 500, 360],
  ['Mineral water 1.5 L', 'Drinks', 500, 320],
  ['Mineral water, pack of 6', 'Drinks', 2700, 1900],
  ['Orange juice 1 L', 'Drinks', 1000, 740],
  ['Ginger juice 50 cl', 'Drinks', 500, 280],
  ['Hibiscus juice 50 cl', 'Drinks', 500, 260],
  ['Cola can 33 cl', 'Drinks', 400, 290],
  ['Washing powder 1 kg', 'Home', 1500, 1150],
  ['Bar soap', 'Home', 350, 230],
  ['Bleach 1 L', 'Home', 800, 560],
  ['Toilet paper, pack of 4', 'Home', 1000, 720],
  ['Plastic bucket 15 L', 'Home', 1750, 1200],
  ['Broom', 'Home', 1000, 600],
  ['Toothpaste', 'Care', 750, 520],
  ['Shampoo 400 ml', 'Care', 1800, 1300],
  ['Body lotion 500 ml', 'Care', 2500, 1800],
  ['Baby diapers, pack of 30', 'Care', 5500, 4500],
  ['LED bulb 9 W', 'Electrical', 1000, 600],
  ['Extension lead, 4 sockets', 'Electrical', 3500, 2300],
  ['Phone charger USB-C', 'Electrical', 3000, 1700],
  ['Earphones', 'Electrical', 2500, 1300],
  ['Table fan', 'Electrical', 18500, 14000],
  ['Rechargeable lamp', 'Electrical', 7500, 5200],
  ['Exercise book 96 pages', 'School', 300, 180],
  ['Ballpoint pens, pack of 10', 'School', 1000, 600],
  ['School bag', 'School', 9000, 6000],
  ['Calculator', 'School', 3500, 2200],
];

const STAGES: Array<[name: string, color: string, probability: number, weight: number]> = [
  ['New', '#7170ff', 10, 26],
  ['Interested', '#5e6ad2', 25, 24],
  ['Quote sent', '#828fff', 50, 22],
  ['Negotiation', '#f59e0b', 75, 14],
  ['Won', '#27a644', 100, 24],
  ['Lost', '#62666d', 0, 12],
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
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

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
      created_at: created,
      updated_at: created,
    };
  });

  const contacts: Contact[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 240; i++) {
    const company = i < companies.length ? companies[i] : pick(companies);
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
      email: `${slug(first)}.${slug(last)}@${company.domain}`,
      phone: `+000 ${int(100, 999)} ${int(100, 999)} ${int(100, 999)}`,
      company_id: company.id,
      status: roll < 0.52 ? 'active' : roll < 0.84 ? 'lead' : roll < 0.95 ? 'inactive' : 'archived',
      owner_id: owner(),
      created_at: created,
      updated_at: created,
    });
  }

  const pipeline_stages: PipelineStage[] = STAGES.map(([name, color, probability], i) => ({
    id: `demo-stage-${i + 1}`,
    name: t(name),
    color,
    position: i,
    probability,
    created_at: at(-400),
    updated_at: at(-400),
  }));

  const deals: Deal[] = [];
  STAGES.forEach(([name, , , count], stageIndex) => {
    for (let i = 0; i < count; i++) {
      const contact = pick(contacts);
      const [request, min, max] = pick(REQUESTS);
      const status: Deal['status'] = name === 'Won' ? 'won' : name === 'Lost' ? 'lost' : 'open';
      const created = status === 'open' ? past(1, 75) : past(40, 300);
      const companyName = companies.find((c) => c.id === contact.company_id)?.name ?? '';
      deals.push({
        id: `demo-deal-${deals.length + 1}`,
        title: t('{request} for {company}', { request: t(request), company: companyName }),
        value: Math.round(int(min, max) / 5000) * 5000,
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
      title: contact ? `${t(title)}: ${contact.first_name} ${contact.last_name}` : t(title),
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
      name: 'Boutique Djigui',
      currency: 'XOF',
      phone: null,
      address: 'Bamako',
      tax_id: null,
      tax_rate: 18,
      receipt_note: null,
    },
  ];
  const products: Product[] = PRODUCTS.map(([name, category, price, cost], i) => ({
    id: `demo-product-${i + 1}`,
    name: t(name),
    category: t(category),
    // 200-299 is the range shops use for their own labels, so no real product has these codes.
    barcode: `20000000${String(i + 1).padStart(5, '0')}`,
    price,
    cost,
    stock: i % 9 === 4 ? int(0, 4) : int(12, 90),
    low_stock: 5,
    created_at: at(-200),
    updated_at: at(-200),
  }));

  const documents: ShopDocument[] = [];
  const document_items: DocumentItem[] = [];
  const payments: Payment[] = [];
  const numbers = new Map<string, number>();
  const methods: PaymentMethod[] = ['cash', 'cash', 'cash', 'orange_money', 'orange_money', 'wave', 'moov_money', 'card'];

  const issue = (
    type: ShopDocument['type'],
    when: number,
    contact: Contact | null,
    lines: Array<[name: string, quantity: number, price: number, product?: Product]>,
    options: Partial<Pick<ShopDocument, 'paid' | 'status' | 'source_id' | 'deal_id' | 'due_date' | 'notes'>> = {},
  ): ShopDocument => {
    const created = new Date(when);
    const key = `${type}${created.getFullYear()}`;
    numbers.set(key, (numbers.get(key) ?? 0) + 1);
    const total = lines.reduce((sum, [, quantity, price]) => sum + quantity * price, 0);
    const company = contact && companies.find((c) => c.id === contact.company_id);
    const paid = options.paid ?? (type === 'invoice' ? total : 0);
    const status = options.status ?? 'issued';
    const doc: ShopDocument = {
      id: `demo-document-${documents.length + 1}`,
      type,
      year: created.getFullYear(),
      number: numbers.get(key)!,
      source_id: options.source_id ?? null,
      deal_id: options.deal_id ?? null,
      contact_id: contact?.id ?? null,
      company_id: company?.id ?? null,
      customer_name: contact ? [company?.name, `${contact.first_name} ${contact.last_name}`].filter(Boolean).join(', ') : null,
      due_date: options.due_date ?? null,
      notes: options.notes ?? null,
      discount: 0,
      tax_rate: 18,
      total,
      paid,
      owed: type === 'invoice' && status === 'issued' ? total - paid : 0,
      status,
      created_at: created.toISOString(),
    };
    documents.push(doc);
    lines.forEach(([name, quantity, unit_price, product], index) =>
      document_items.push({
        id: `demo-item-${document_items.length + 1}`,
        document_id: doc.id,
        position: index + 1,
        product_id: product?.id ?? null,
        name,
        quantity,
        unit_price,
        unit_cost: product?.cost ?? Math.round(unit_price * 0.78),
      }),
    );
    if (paid > 0) {
      payments.push({
        id: `demo-payment-${payments.length + 1}`,
        document_id: doc.id,
        method: contact?.company_id && total > 200_000 ? 'transfer' : pick(methods),
        amount: paid,
        created_at: doc.created_at,
      });
    }
    return doc;
  };

  const day = (time: number) => new Date(time).toISOString().slice(0, 10);
  const orders = deals.filter((deal) => deal.status !== 'lost');
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  for (let back = 30; back >= 0; back--) {
    const opening = start.getTime() - back * DAY + 8 * 60 * 60 * 1000;
    const closing = Math.min(now, opening + 11 * 60 * 60 * 1000);
    // Before opening time today, the morning's sales are placed just after midnight.
    const from = closing > opening ? opening : start.getTime() - back * DAY;
    const span = Math.max(60_000, (back === 0 ? now : closing) - from);
    const sales = back === 0 ? 9 : int(9, 17);
    for (let i = 0; i < sales; i++) {
      const when = from + Math.floor((span * (i + 1)) / (sales + 1));
      const lines = new Map<Product, number>();
      for (let n = int(1, 4); n > 0; n--) lines.set(pick(products), int(1, 3));
      const items = [...lines].map(([p, quantity]): [string, number, number, Product] => [p.name, quantity, p.price, p]);
      const total = items.reduce((sum, [, quantity, price]) => sum + quantity * price, 0);
      const credit = random() < 0.06;
      issue('invoice', when, credit || random() < 0.15 ? pick(contacts) : null, items, credit ? { paid: Math.floor(total / 1000) * 500 } : {});
    }
    // Bigger orders: a quote, sometimes invoiced and delivered.
    const deal = orders[(30 - back) % orders.length];
    const contact = contacts.find((c) => c.id === deal.contact_id) ?? null;
    if (contact && back > 0) {
      const lines: Array<[string, number, number]> = [
        [deal.title.split(` ${t('for')} `)[0], 1, (deal.value ?? 0) - 50_000],
        [t('Delivery and installation'), 1, 50_000],
      ];
      const won = deal.status === 'won' || back % 3 === 0;
      const when = closing - 30 * 60_000;
      const quote = issue(back % 4 === 0 ? 'proforma' : 'quote', when, contact, lines, {
        deal_id: deal.id,
        due_date: day(when + 15 * DAY),
        status: won ? 'invoiced' : 'issued',
      });
      if (won) {
        const invoice = issue('invoice', when + 10 * 60_000, contact, lines, {
          source_id: quote.id,
          deal_id: deal.id,
          due_date: day(when + 30 * DAY),
          paid: back % 2 ? undefined : Math.round(quote.total / 2),
        });
        if (back % 5 === 0) issue('delivery_note', when + 20 * 60_000, contact, lines, { source_id: invoice.id });
      }
    }
  }

  return { profiles, companies, contacts, pipeline_stages, deals, activities, tasks, orgs, products, documents, document_items, payments, stock_movements: [] };
}

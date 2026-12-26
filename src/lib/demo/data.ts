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
  ['Cybercafé Badala', 'Technology', '1-10'],
  ['Hôtel Djoliba', 'Other', '51-200'],
  ['Kora Logistique', 'Logistics', '51-200'],
  ['Comptabilité du Fleuve', 'Consulting', '1-10'],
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
  ['Salle de jeux Énergie', 'Media', '1-10'],
  ['Fret Dakar Bamako', 'Logistics', '201-1000'],
  ['Éditions Griot', 'Media', '11-50'],
  ['Marbres de Koulikoro', 'Manufacturing', '51-200'],
  ['Mandé Conseil', 'Consulting', '11-50'],
  ['Cabinet dentaire Sourire', 'Healthcare', '1-10'],
  ['Énergie Harmattan', 'Technology', '51-200'],
  ['Imprimerie du Marché', 'Media', '11-50'],
  ['Parc Artisanal', 'Real Estate', '51-200'],
  ['Crèche Les Baobabs', 'Education', '11-50'],
  ['Photocopie de la Gare', 'Retail', '1-10'],
  ['Secrétariat Chez Tanti', 'Other', '1-10'],
  ['Formation Avenir Plus', 'Education', '11-50'],
  ['Meubles Ébène', 'Retail', '11-50'],
  ['Teranga Télécom', 'Technology', '1001-5000'],
  ['Fret du Sahel', 'Logistics', '51-200'],
  ['Auto-école Moringa', 'Education', '1-10'],
  ['Librairie du Savoir', 'Retail', '11-50'],
  ['Outillage du Port', 'Manufacturing', '51-200'],
  ['Azalaï Paiements', 'Finance', '51-200'],
  ['Studio photo Lumière', 'Media', '1-10'],
  ['Comptoir de Kati', 'Retail', '51-200'],
  ['Optique Claire', 'Healthcare', '1-10'],
  ['Architectes de Djenné', 'Consulting', '11-50'],
  ['Sono et Cérémonies', 'Media', '1-10'],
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
  /** How often it sells, compared with the others. */
  weight: number;
  unit?: string;
  /** What the serial numbers of its pieces start with. Without it, the pieces have none. */
  serials?: string;
  /** Bought once, at the start of the month, and sold until only `left` remain. */
  stocked?: number;
  left?: number;
  /** Warns when this many remain, if not the usual number for its price. */
  low?: number;
}

/** What the demo shop sells, in FCFA. The rest of this file calls a product by its key here. */
const PRODUCTS = {
  usb64: { name: 'USB key 64 GB', category: 'Accessories', price: 6000, cost: 4300, weight: 4 },
  usb32: { name: 'USB key 32 GB', category: 'Accessories', price: 4000, cost: 2700, weight: 5, stocked: 40, left: 6, low: 10 },
  memoryCard: { name: 'Memory card 64 GB', category: 'Accessories', price: 5500, cost: 3800, weight: 5, stocked: 35, left: 0 },
  mouse: { name: 'USB mouse', category: 'Accessories', price: 2500, cost: 1400, weight: 5 },
  wirelessMouse: { name: 'Wireless mouse', category: 'Accessories', price: 5000, cost: 3000, weight: 4 },
  keyboard: { name: 'USB keyboard, AZERTY', category: 'Accessories', price: 5000, cost: 3200, weight: 3 },
  keyboardSet: { name: 'Wireless keyboard and mouse', category: 'Accessories', price: 12500, cost: 8500, weight: 1 },
  phoneCharger: { name: 'USB-C charger 25 W', category: 'Accessories', price: 5000, cost: 2900, weight: 8 },
  laptopCharger: { name: 'Laptop charger 65 W', category: 'Accessories', price: 12500, cost: 8000, weight: 3, stocked: 14, left: 2 },
  usbCable: { name: 'USB-C cable 1 m', category: 'Accessories', price: 1500, cost: 650, weight: 9 },
  microCable: { name: 'Micro-USB cable 1 m', category: 'Accessories', price: 1000, cost: 400, weight: 5 },
  hdmiCable: { name: 'HDMI cable 2 m', category: 'Accessories', price: 3000, cost: 1600, weight: 4 },
  phoneCase: { name: 'Phone case', category: 'Accessories', price: 2000, cost: 750, weight: 7 },
  screenGlass: { name: 'Screen protector', category: 'Accessories', price: 1500, cost: 450, weight: 7 },
  earphones: { name: 'Wired earphones, USB-C', category: 'Accessories', price: 2500, cost: 1300, weight: 6 },
  headset: { name: 'Bluetooth headset', category: 'Accessories', price: 12500, cost: 8000, weight: 2 },
  laptopBag: { name: 'Laptop bag 15.6 inches', category: 'Accessories', price: 9000, cost: 5800, weight: 2 },
  refurbishedLaptop: { name: 'Refurbished laptop 8/256 GB', category: 'Computers', price: 145000, cost: 120000, weight: 6, serials: 'PCR' },
  laptop: { name: '14-inch laptop, 8/256 GB', category: 'Computers', price: 245000, cost: 215000, weight: 6, serials: 'PCP' },
  bigLaptop: { name: '15.6-inch laptop, 16/512 GB', category: 'Computers', price: 395000, cost: 352000, weight: 1, serials: 'PCP' },
  desktop: { name: 'Desktop computer, 8/256 GB', category: 'Computers', price: 185000, cost: 160000, weight: 2, serials: 'PCB' },
  monitor: { name: '22-inch monitor, Full HD', category: 'Computers', price: 65000, cost: 54000, weight: 2, serials: 'ECR' },
  bigMonitor: { name: '27-inch monitor, Full HD', category: 'Computers', price: 115000, cost: 98000, weight: 1, serials: 'ECR' },
  phone: { name: '4G phone 64 GB', category: 'Phones and tablets', price: 68000, cost: 59000, weight: 8, serials: 'TEL' },
  bigPhone: { name: '4G phone 128 GB', category: 'Phones and tablets', price: 95000, cost: 83000, weight: 5, serials: 'TEL' },
  fastPhone: { name: '5G phone 256 GB', category: 'Phones and tablets', price: 165000, cost: 147000, weight: 2, serials: 'TEL' },
  keypadPhone: { name: 'Keypad phone, 2 SIM', category: 'Phones and tablets', price: 12500, cost: 9800, weight: 6, serials: 'TEL' },
  smallTablet: { name: '7-inch tablet 32 GB', category: 'Phones and tablets', price: 42500, cost: 35500, weight: 2, serials: 'TAB' },
  tablet: { name: '10-inch 4G tablet 64 GB', category: 'Phones and tablets', price: 98000, cost: 85000, weight: 2, serials: 'TAB' },
  ssd256: { name: 'SSD 256 GB SATA', category: 'Components and storage', price: 22500, cost: 17500, weight: 2 },
  ssd512: { name: 'SSD 512 GB SATA', category: 'Components and storage', price: 37500, cost: 30000, weight: 2 },
  ssd1000: { name: 'SSD 1 TB NVMe', category: 'Components and storage', price: 75000, cost: 63000, weight: 1 },
  externalDisk: { name: 'External hard drive 1 TB', category: 'Components and storage', price: 42500, cost: 35000, weight: 1 },
  laptopMemory: { name: 'Laptop RAM 8 GB DDR4', category: 'Components and storage', price: 22500, cost: 17500, weight: 2 },
  desktopMemory: { name: 'Desktop RAM 16 GB DDR4', category: 'Components and storage', price: 42500, cost: 35000, weight: 1 },
  powerSupply: { name: 'PC power supply 500 W', category: 'Components and storage', price: 22500, cost: 16500, weight: 1 },
  inkPrinter: { name: '3-in-1 inkjet printer', category: 'Printers and ink', price: 75000, cost: 64000, weight: 2, serials: 'IMP' },
  laserPrinter: { name: 'Black and white laser printer', category: 'Printers and ink', price: 115000, cost: 99000, weight: 2, serials: 'IMP' },
  blackInk: { name: 'Black ink bottle 70 ml', category: 'Printers and ink', price: 6500, cost: 4300, weight: 4, unit: 'bottle' },
  colourInk: { name: 'Colour ink bottle 70 ml', category: 'Printers and ink', price: 6500, cost: 4300, weight: 3, unit: 'bottle' },
  toner: { name: 'Compatible black toner', category: 'Printers and ink', price: 17500, cost: 12000, weight: 3, stocked: 14, left: 4, low: 5 },
  paper: { name: 'A4 paper, 500 sheets', category: 'Printers and ink', price: 3500, cost: 2900, weight: 5, unit: 'ream' },
  router4g: { name: '4G Wi-Fi router', category: 'Network', price: 35000, cost: 28500, weight: 3, serials: 'RTR' },
  router: { name: 'Dual-band Wi-Fi router', category: 'Network', price: 27500, cost: 21500, weight: 2, serials: 'RTR' },
  switch8: { name: '8-port Gigabit switch', category: 'Network', price: 17500, cost: 13000, weight: 1 },
  networkCable: { name: 'Network cable RJ45 5 m', category: 'Network', price: 2500, cost: 1300, weight: 3 },
  cableReel: { name: 'Network cable Cat 6, 305 m reel', category: 'Network', price: 75000, cost: 62000, weight: 1, unit: 'reel' },
  wifiAdapter: { name: 'USB Wi-Fi adapter', category: 'Network', price: 6500, cost: 4100, weight: 2 },
  ups: { name: 'UPS 650 VA', category: 'Power', price: 42500, cost: 35000, weight: 4, serials: 'OND' },
  bigUps: { name: 'UPS 1500 VA', category: 'Power', price: 105000, cost: 89000, weight: 1, serials: 'OND' },
  surgeProtector: { name: 'Surge protector, 6 sockets', category: 'Power', price: 8500, cost: 5600, weight: 3 },
  powerBank: { name: 'Power bank 20,000 mAh', category: 'Power', price: 15000, cost: 10500, weight: 3 },
} satisfies Record<string, SampleProduct>;

type ProductKey = keyof typeof PRODUCTS;
const KEYS = Object.keys(PRODUCTS) as ProductKey[];
const sampleOf = (key: ProductKey): SampleProduct => PRODUCTS[key];

/** Cheap things are bought by the box and expensive ones by a few: when to warn, when to buy again, and how many. */
function habits({ price, serials, low }: SampleProduct): { low: number; reorder: number; lot: [min: number, max: number] } {
  if (serials) return { low: low ?? 1, reorder: 3, lot: [3, 5] };
  if (price <= 3000) return { low: low ?? 10, reorder: 25, lot: [40, 80] };
  if (price <= 10_000) return { low: low ?? 5, reorder: 12, lot: [15, 30] };
  return { low: low ?? 2, reorder: 6, lot: [6, 12] };
}

const SUPPLIERS: Array<[name: string, categories: string[]]> = [
  ['Sahel Micro Distribution', ['Computers', 'Components and storage']],
  ['Grossiste Mobile du Mandé', ['Phones and tablets']],
  ['Comptoir des Accessoires', ['Accessories']],
  ['Bureautique du Fleuve', ['Printers and ink']],
  ['Réseaux et Énergie Import', ['Network', 'Power']],
];

/** What leads ask for, and how many. */
const REQUESTS: Array<[product: ProductKey, quantities: number[]]> = [
  ['laptop', [2]],
  ['refurbishedLaptop', [2, 3, 4]],
  ['desktop', [2, 3]],
  ['monitor', [3, 4, 6]],
  ['phone', [3, 5]],
  ['tablet', [2, 4]],
  ['laserPrinter', [2, 3]],
  ['ups', [3, 5, 8]],
  ['router4g', [2, 3]],
  ['usb32', [30, 50]],
  ['toner', [10, 15]],
];

/** What people take home and pay later. */
const CREDIT_BASKETS: Array<Array<[product: ProductKey, quantity: number]>> = [
  [['phone', 1], ['phoneCase', 1], ['screenGlass', 1]],
  [['blackInk', 2], ['colourInk', 1], ['paper', 2]],
  [['ssd256', 1], ['laptopMemory', 1]],
  [['router4g', 1], ['networkCable', 2]],
];

/** Customers' open orders: days ago, and what they wait for. */
const ORDERS: Record<number, Array<[product: ProductKey, quantity: number]>> = {
  7: [['desktop', 3], ['monitor', 3]],
  3: [['switch8', 2], ['networkCable', 20]],
  1: [['router', 2], ['ups', 2]],
};

/** What often leaves the shop with a machine. */
const EXTRAS: Partial<Record<ProductKey, ProductKey[]>> = {
  laptop: ['laptopBag', 'wirelessMouse'],
  refurbishedLaptop: ['laptopBag', 'mouse'],
  bigLaptop: ['laptopBag', 'wirelessMouse'],
  desktop: ['keyboard', 'mouse'],
  monitor: ['hdmiCable'],
  bigMonitor: ['hdmiCable'],
  phone: ['phoneCase', 'screenGlass'],
  bigPhone: ['phoneCase', 'screenGlass'],
  fastPhone: ['phoneCase', 'phoneCharger'],
  inkPrinter: ['blackInk', 'paper'],
  laserPrinter: ['paper'],
};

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
    ['Follow-up call on the proposal', 'They like the models and want a clearer delivery date.'],
    ['Pricing call', 'Asked whether payment can be split in two parts.'],
    ['Check-in call', 'Happy with the last order. Will buy again next month.'],
    ['Missed call, left a message', 'Try again in the morning.'],
  ],
  email: [
    ['Sent quote and price list', 'Included three options and delivery.'],
    ['Sent photos of the products', 'They asked for a model with more memory.'],
    ['Sent contract for signature', 'Waiting for the finance director.'],
    ['Answered questions', 'Warranty, delivery and payment.'],
    ['Introduction email', 'Referred by an existing client.'],
  ],
  meeting: [
    ['Visit to the shop', 'They looked at the models on display.'],
    ['Order meeting', 'Agreed on quantities and delivery dates.'],
    ['On-site visit', 'Counted the desks and the network sockets.'],
    ['Contract review', 'Two small changes to the payment terms.'],
    ['Yearly review', 'Discussed what they will need next year.'],
  ],
  note: [
    ['Budget approved', 'Confirmed by the director. Wants the computers next month.'],
    ['Prefers WhatsApp to email', 'Usually answers in the afternoon.'],
    ['Comparing us with one competitor', 'Price is close. The warranty will decide it.'],
    ['New decision maker', 'The IT manager now follows this order.'],
    ['Second address', 'Half of the order goes to the other office.'],
  ],
};

const PLANNED: Array<[type: Activity['type'], subject: string, description: string]> = [
  ['meeting', 'Show the products', 'Bring a laptop and a printer to show.'],
  ['meeting', 'Contract meeting', 'Final questions before signing.'],
  ['meeting', 'Site visit', 'Count the desks and the network sockets.'],
  ['call', 'Follow-up call', 'Confirm the installation date.'],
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
  ['Check in after delivery', 'Ask if every computer works.'],
  ['Confirm the driver', 'Delivery in the morning.'],
  ['Update contact details', 'New phone number and job title.'],
  ['Prepare the order', 'Install the system and note the serial numbers.'],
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
  /** Never later than now: early in the morning, "today at 10:00" is yesterday's. */
  const past = (min: number, max: number) => {
    const when = at(-int(min, max));
    return Date.parse(when) <= now ? when : new Date(Date.parse(when) - DAY).toISOString();
  };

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

  const buyers = contacts.filter((contact) => contact.company_id);
  const deals: Deal[] = [];
  const requests = new Map<string, [product: ProductKey, quantity: number]>();
  STAGES.forEach(([, , , count, status], stageIndex) => {
    for (let i = 0; i < count; i++) {
      // Mostly businesses and schools: they are the ones that buy several at once.
      const contact = pick(random() < 0.8 ? buyers : contacts);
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
      name: 'Sanfè Informatique',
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
  KEYS.forEach((key, i) => {
    const sample = sampleOf(key);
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
        low_stock: habits(sample).low,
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
  const idOf = Object.fromEntries(KEYS.map((key, i) => [key, data.products[i].id])) as Record<ProductKey, string>;
  const product = (key: ProductKey) => data.products.find((p) => p.id === idOf[key]) as Product;
  const line = (key: ProductKey, quantity: number, extra: object = {}) => ({
    product_id: idOf[key],
    name: product(key).name,
    quantity,
    unit_price: product(key).price,
    ...extra,
  });
  /** A line that takes its pieces out of the shop, with their serial numbers. */
  const sold = (key: ProductKey, quantity: number) => {
    if (!sampleOf(key).serials) return line(key, quantity);
    const pieces = data.serials.filter((s) => s.product_id === idOf[key] && !s.document_id).slice(0, quantity);
    return line(key, quantity, { serials: pieces.map((s) => s.serial) });
  };
  const totalOf = (items: Array<{ quantity: number; unit_price: number }>) => items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  const numbered: Record<string, number> = {};
  /** The next serial numbers of a product that has them, such as TEL-26-0001. */
  const newSerials = (key: ProductKey, quantity: number) => {
    const prefix = sampleOf(key).serials;
    if (!prefix) return undefined;
    return Array.from({ length: quantity }, () => {
      numbered[prefix] = (numbered[prefix] ?? 0) + 1;
      return `${prefix}-26-${String(numbered[prefix]).padStart(4, '0')}`;
    });
  };
  const deliver = (when: number, wanted: Array<[key: ProductKey, quantity: number]>, paid = true) => {
    for (const supplier of suppliers) {
      const items = wanted.filter(([key]) => product(key).supplier_id === supplier.id);
      if (items.length === 0) continue;
      run(when, 'receive_delivery', {
        p_supplier: supplier.id,
        p_supplier_invoice: String(int(1000, 9999)),
        p_paid: paid,
        p_items: items.map(([key, quantity]) => ({ product_id: idOf[key], quantity, unit_cost: product(key).cost, serials: newSerials(key, quantity) })),
      });
    }
  };
  const customer = (contact: Contact) => ({ p_contact: contact.id, p_company: contact.company_id });

  const methods: PaymentMethod[] = ['cash', 'cash', 'cash', 'cash', 'orange_money', 'orange_money', 'wave', 'moov_money', 'card'];
  const repeated = (keys: ProductKey[]) => keys.flatMap((key) => Array<ProductKey>(sampleOf(key).weight).fill(key));
  const small = repeated(KEYS.filter((key) => !sampleOf(key).serials));
  const machines = repeated(KEYS.filter((key) => sampleOf(key).serials));
  /** How many can be sold before the shelf looks empty, or before what must be left at the end of the month. */
  const spare = (key: ProductKey) => product(key).stock - (sampleOf(key).left ?? habits(sampleOf(key)).low + 1);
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
      deliver(from - 2 * HOUR, KEYS.map((key) => [key, sampleOf(key).stocked ?? int(...habits(sampleOf(key)).lot)]));
    } else if (back > 0) {
      const low = KEYS.flatMap((key) => {
        const { reorder, lot } = habits(sampleOf(key));
        return sampleOf(key).stocked !== undefined || product(key).stock >= reorder ? [] : [[key, int(...lot)] as [ProductKey, number]];
      });
      deliver(from - 30 * 60_000, low, back % 7 !== 3);
    }
    for (const { action } of later.filter((item) => item.back === back)) action(from + 60_000);

    const sunday = new Date(opening).getDay() === 0;
    const sales = back === 0 ? 9 : sunday ? 6 : int(10, 17);
    // A phone, a computer or a printer leaves the shop on most days: with an order, or one by one.
    const withMachine = new Set(Array.from({ length: back === 0 ? 1 : sunday || back % 2 === 0 ? 0 : pick([1, 2, 2]) }, () => int(0, sales - 1)));
    for (let i = 0; i < sales; i++) {
      const when = from + Math.floor((span * (i + 1)) / (sales + 2));
      at(when, () => {
      const wanted = new Map<ProductKey, number>();
      const take = (key: ProductKey, quantity: number) => {
        const free = Math.min(quantity, spare(key));
        if (free > 0) wanted.set(key, free);
      };
      const machine = withMachine.has(i) ? pick(machines) : null;
      if (machine) {
        take(machine, 1);
        for (const extra of EXTRAS[machine] ?? []) if (random() < 0.5) take(extra, 1);
      } else {
        for (let n = int(1, 3); n > 0; n--) {
          const key = pick(small);
          const { price } = PRODUCTS[key];
          take(key, price <= 3000 ? int(1, 3) : price <= 7000 ? int(1, 2) : 1);
        }
      }
      if (wanted.size === 0) take('usbCable', 1);
      const items = [...wanted].map(([key, quantity]) => sold(key, quantity));
      run(when, 'create_document', {
        p_type: 'invoice',
        p_items: items,
        p_paid: totalOf(items),
        p_method: pick(methods),
        // The name is often written down for the warranty of a machine.
        ...(random() < (machine ? 0.7 : 0.2) ? customer(pick(contacts)) : {}),
      });
      });
    }

    for (const [n, [, days, paidAfter]] of CREDIT.entries()) {
      if (CREDIT[n][0] !== back) continue;
      at(from + span * 0.4, () => {
      const person = private_[n % private_.length];
      const items = CREDIT_BASKETS[n % CREDIT_BASKETS.length].map(([key, quantity]) => sold(key, quantity));
      const total = totalOf(items);
      const paid = n % 4 === 0 ? 25_000 : 0;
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
      const isWon = back % 2 === 0;
      const deal = (isWon ? won : quoted)[Math.floor(back / 2) % quoted.length];
      const contact = contacts.find((c) => c.id === deal.contact_id) as Contact;
      const [key, quantity] = requests.get(deal.id) as [ProductKey, number];
      const order = { p_items: [line(key, quantity)], p_deal: deal.id, p_discount: quantity >= 5 ? 5 : 0, p_discount_unit: 'percent', ...customer(contact) };
      const when = from + span * 0.7;
      at(when, () => {
      const quote = run(when, 'create_document', {
        ...order,
        p_type: back % 5 === 0 ? 'proforma' : 'quote',
        p_due_date: localDay(new Date(when + 15 * DAY)),
      });
      if (isWon) {
        deliver(when + 20_000, [[key, quantity]]);
        const pieces = [sold(key, quantity)];
        const total = data.documents[data.documents.length - 1].total;
        const credit = back % 10 === 4;
        const invoice = run(when + 40_000, 'create_document', {
          ...order,
          p_items: pieces,
          p_type: 'invoice',
          p_source: quote,
          p_due_date: localDay(new Date(when + 30 * DAY)),
          p_paid: credit ? Math.floor(total / 2000) * 1000 : total,
          p_method: 'transfer',
        });
        if (back % 6 === 0) {
          run(when + 60_000, 'create_document', {
            ...order,
            p_items: pieces,
            p_type: back % 12 === 0 ? 'transport_note' : 'delivery_note',
            p_source: invoice,
            p_deliver_to: 'Badalabougou, Bamako',
            ...(back % 12 === 0 ? { p_vehicle: 'BA 0000 MD', p_route: 'Hamdallaye, Badalabougou' } : {}),
          });
        }
      }
      });
    }

    // Delivered three times to the same internet café, to charge on one invoice.
    if ([6, 4, 2].includes(back)) {
      at(from + span * 0.5, () => run(from + span * 0.5, 'create_document', {
        p_type: 'delivery_note',
        p_items: [line('paper', 2), line('blackInk', 3)],
        p_deliver_to: 'Badalabougou, Bamako',
        ...customer(contacts[0]),
      }));
    }
    const ordered = ORDERS[back];
    if (ordered) {
      at(from + span * 0.6, () => run(from + span * 0.6, 'create_document', { p_type: 'order', p_items: ordered.map(([key, quantity]) => line(key, quantity)), p_deliver_to: 'Kalaban Coura, Bamako', ...customer(contacts[back]) }));
    }
    if (back === 9 || back === 1) {
      const when = from + span * 0.85;
      at(when, () => {
      const last = data.documents
        .filter((doc) => doc.type === 'invoice' && doc.status === 'issued' && doc.owed === 0 && !doc.source_id)
        .pop();
      run(when, 'cancel_invoice', { p_document: last?.id, p_reason: back === 9 ? t('Does not fit the customer’s device') : t('The customer changed their mind') });
      });
    }
    if (back === 11) at(from + span * 0.2, () => run(from + span * 0.2, 'adjust_stock', { p_product: idOf.screenGlass, p_change: -2, p_reason: 'removal', p_note: t('Broken in the box') }));
    if (back === 8) at(from + span * 0.2, () => run(from + span * 0.2, 'count_stock', { p_product: idOf.usbCable, p_counted: product('usbCable').stock - 1, p_note: t('Monthly count') }));

    if (back === 1) {
      // Whatever is above the planned quantity leaves in one last sale; anything below arrives.
      at(from + span * 0.95, () => {
      const extra: ReturnType<typeof line>[] = [];
      KEYS.forEach((key) => {
        const { left } = sampleOf(key);
        if (left === undefined) return;
        if (product(key).stock > left) extra.push(line(key, product(key).stock - left));
        else if (product(key).stock < left) run(from + span * 0.95, 'adjust_stock', { p_product: idOf[key], p_change: left - product(key).stock, p_reason: 'restock' });
      });
      if (extra.length > 0) {
        run(from + span * 0.96, 'create_document', { p_type: 'invoice', p_items: extra, p_paid: totalOf(extra), p_method: 'orange_money' });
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

import type { Activity, Company, Contact, Deal, PipelineStage, Profile, Task } from '../../types/schema';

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
}

export const DEMO_USER_ID = 'demo-profile-1';

const DAY = 24 * 60 * 60 * 1000;

const TEAM = ['Demo User', 'Nadia Traoré', 'Paulo Domingos', 'Inês Cardoso'];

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

const PRODUCTS: Array<[title: string, min: number, max: number]> = [
  ['Website redesign', 2_000, 12_000],
  ['Online booking system', 6_000, 24_000],
  ['Online store launch', 7_000, 30_000],
  ['CRM rollout', 9_000, 45_000],
  ['Mobile app', 18_000, 85_000],
  ['Stock management setup', 5_000, 28_000],
  ['WhatsApp automation', 1_500, 9_000],
  ['Annual support plan', 1_200, 14_000],
  ['Staff training package', 1_000, 7_500],
  ['Data dashboard', 4_000, 26_000],
  ['Payment integration', 3_000, 18_000],
  ['Network installation', 8_000, 60_000],
];

const STAGES: Array<[name: string, color: string, probability: number, weight: number]> = [
  ['Lead', '#7170ff', 10, 26],
  ['Qualified', '#5e6ad2', 25, 24],
  ['Proposal', '#828fff', 50, 22],
  ['Negotiation', '#f59e0b', 75, 14],
  ['Closed Won', '#27a644', 100, 24],
  ['Closed Lost', '#62666d', 0, 12],
];

const SUBJECTS: Record<Activity['type'], Array<[subject: string, description: string]>> = {
  call: [
    ['Discovery call', 'Went through current tools, team size and what slows them down.'],
    ['Follow-up call on the proposal', 'They like the scope and want a clearer delivery date.'],
    ['Pricing call', 'Asked whether payment can be split in two parts.'],
    ['Check-in call', 'Everything is running well. Interested in adding two more users.'],
    ['Missed call, left a message', 'Try again in the morning.'],
  ],
  email: [
    ['Sent proposal and price list', 'Included three options and the maintenance plan.'],
    ['Shared case study', 'Similar company, delivered in five weeks.'],
    ['Sent contract for signature', 'Waiting for the finance director.'],
    ['Answered technical questions', 'Hosting, backups and data export.'],
    ['Introduction email', 'Referred by an existing client.'],
  ],
  meeting: [
    ['Product demo with the team', 'Four people attended. The dashboard got the best reaction.'],
    ['Kick-off meeting', 'Agreed on milestones, contacts and weekly updates.'],
    ['On-site visit', 'Saw how orders are handled today, mostly on paper.'],
    ['Contract review', 'Two small changes to the payment terms.'],
    ['Quarterly review', 'Usage is up. Discussed plans for next year.'],
  ],
  note: [
    ['Budget approved', 'Confirmed by the director. Wants to start next month.'],
    ['Prefers WhatsApp to email', 'Usually answers in the afternoon.'],
    ['Comparing us with one competitor', 'Price is close. Support will decide it.'],
    ['New decision maker', 'Operations manager now owns this project.'],
    ['Asked for a French version', 'Needed for the second office.'],
  ],
};

const PLANNED: Array<[type: Activity['type'], subject: string, description: string]> = [
  ['meeting', 'Product demo', 'Show the pipeline and the reports.'],
  ['meeting', 'Contract meeting', 'Final questions before signing.'],
  ['meeting', 'Site visit', 'See how orders are handled today.'],
  ['call', 'Follow-up call', 'Confirm the start date.'],
  ['call', 'Pricing call', 'Go through the three options.'],
  ['email', 'Send updated quote', 'Add the training option.'],
];

const TASKS: Array<[title: string, description: string]> = [
  ['Send revised proposal', 'Include the split payment option.'],
  ['Schedule product demo', 'Offer two time slots.'],
  ['Prepare contract', 'Use the standard template.'],
  ['Call back about pricing', 'They asked for a call after lunch.'],
  ['Send invoice', 'First half of the project fee.'],
  ['Collect logo and photos', 'Needed before design starts.'],
  ['Check in after delivery', 'Ask for a short testimonial.'],
  ['Confirm meeting room', 'Six people expected.'],
  ['Update contact details', 'New phone number and job title.'],
  ['Prepare training session', 'Two hours, for the sales team.'],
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
    name,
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
      const [product, min, max] = pick(PRODUCTS);
      const status: Deal['status'] = name === 'Closed Won' ? 'won' : name === 'Closed Lost' ? 'lost' : 'open';
      const created = status === 'open' ? past(1, 75) : past(40, 300);
      const companyName = companies.find((c) => c.id === contact.company_id)?.name ?? '';
      deals.push({
        id: `demo-deal-${deals.length + 1}`,
        title: `${product} for ${companyName}`,
        value: Math.round(int(min, max) / 100) * 100,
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
      subject,
      description,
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
      title: contact ? `${title}: ${contact.first_name} ${contact.last_name}` : title,
      description,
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

  return { profiles, companies, contacts, pipeline_stages, deals, activities, tasks };
}

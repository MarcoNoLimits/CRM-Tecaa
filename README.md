# CRM-Tecaa

**Quotes, invoices, stock and customers for small shops, in French and English.**

**Live demo:** [crm.tecaa.xyz/demo](https://crm.tecaa.xyz/demo). No account needed. It runs on sample data in your own browser.

## Modules

| Module | What it does |
|---|---|
| **Today** | Today's sales, who owes you, what to reorder, best sellers |
| **Sell** | Quick sales by tapping or scanning products |
| **Documents** | Quotes, proformas, orders, invoices, delivery and transport notes, credit notes, as PDF, on a receipt printer or on WhatsApp |
| **Products** | Prices and stock. Scan a barcode to add a product, or import a list from Excel |
| **Restock, Reports** | Deliveries and suppliers, sales by period, closing the day |
| **Customers, Companies** | Everyone you sell to, with their documents and what they owe |
| **Leads** | Drag-and-drop board of possible sales, each one tap from a quote |
| **Tasks, Activities** | To-dos, calls, meetings and notes |
| **Settings** | Shop details, tax, currency, language, lead stages, team |

What comes next is in [`docs/PLAN.md`](docs/PLAN.md).

A command palette and side drawers (rather than modal dialogs) keep you in context, and changes to customers, leads and tasks show at once and are rolled back if the server rejects them. Sales and stock wait for the database.

## Architecture

There's no API server: the React app talks to Supabase directly, and Postgres row-level security decides what each user may read or write. Server-only logic, when it's needed, goes in Supabase Edge Functions.

| Layer | Choice |
|---|---|
| App | React 19, Vite, TypeScript |
| Routing | React Router v7 |
| Server state | TanStack Query v5 (caching and optimistic updates) |
| UI state | Zustand |
| Forms | React Hook Form + Zod |
| UI | Radix UI primitives, Tailwind CSS, lucide-react icons |
| Drag and drop | dnd-kit |
| Backend | Supabase: Postgres with RLS, Auth |
| Quality | Biome (lint and format), Vitest + Testing Library, Playwright |

The database schema is in [`supabase/migrations/`](supabase/migrations/): customers, leads, tasks, products, documents, payments and stock, in a dedicated `crm` schema.

## Running locally

```bash
npm ci
cp .env.example .env    # set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Type-check and build |
| `npm test` | Unit tests (Vitest) |
| `npx playwright test` | End-to-end tests for sign-in, the shop and the CRM |
| `npm run lint` | Biome checks |

## Access

Accounts are invitation-only. The Supabase project is shared with other apps, so the CRM keeps its own access list. To let someone in, add their account in the SQL editor:

```sql
insert into crm.profiles (id, full_name) select id, 'Their Name' from auth.users where email = 'person@example.com'
  on conflict (id) do nothing;
insert into crm.members (user_id, org_id) select u.id, o.id from auth.users u, crm.orgs o
  where u.email = 'person@example.com' and o.name = 'Shop Name';
```

## Deployment

Cloudflare Workers static assets, configured in [`wrangler.jsonc`](wrangler.jsonc). `npx wrangler deploy` builds and publishes to crm.tecaa.xyz.

## Project structure

```
src/routes/       one folder per module, plus auth
src/components/   module components (drawers, Kanban board, data table) and UI primitives
src/hooks/        TanStack Query hooks per entity
src/stores/       Zustand stores (auth, UI)
src/lib/          Supabase client, constants, utilities
e2e/              Playwright tests
supabase/         config and migrations
```

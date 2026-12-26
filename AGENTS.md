# CRM Web App — Agent Context

> This file provides architectural context for AI agents working on this project.
> When a new agent enters this project, read this file first to understand all
> decisions already made — do not re-negotiate the stack, design, or patterns.

---

## Read first: what this app is now

The CRM is growing into an invoicing and stock app for shops, with leads kept. `docs/PLAN.md` has the goal,
the rules, what is done and what comes next. Where it differs from older sections below, it wins.

| Where | What |
|-------|------|
| `supabase/migrations/0005_shop.sql`, `0006_design_crm.sql` | Shops (`orgs`), products, documents, payments, stock, suppliers, imports, daily closing, and the only functions allowed to change them |
| `src/hooks/use-shop.ts` | All queries and calls for the shop. `useCreateDocument` is the one door for every sale |
| `src/lib/pricing.ts` | Discounts and rounding, only as a preview: the saved total is the database's |
| `src/lib/documents.ts`, `src/lib/pdf.ts` | Names, numbers, WhatsApp texts; the A4 PDF |
| `src/routes/{dashboard,till,products,documents,restock,reports}` | The shop screens, each with its own folder in `src/components/` |
| `src/lib/cart.ts`, `src/lib/find-product.ts`, `src/components/till/` | The sale page: a search that forgives mistakes, lines, payment. Each piece has one serial number and nobody chooses it: the piece scanned, else the next in stock |
| `src/lib/barcode.ts`, `src/components/shop/scanner.tsx` | Name lookup by barcode; camera scanner |
| `src/lib/i18n.ts`, `src/lib/locales/fr/` | `t('English text')`, French by default, one file of texts per area; the test fails when one is missing |
| `src/lib/demo/` | The demo. `shop.ts` mirrors the SQL functions: change both together. `parity.test.ts` runs both and compares |

In the code a lead is still called `deal` and a customer `contact`; only the texts on screen changed.
Every push to `main` publishes https://crm.tecaa.xyz. Commits carry no Claude attribution (owner's rule).

---

## Tech Stack (locked — do not change without user request)

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Frontend** | React 19 + Vite + TypeScript | Fast dev, full type safety |
| **Styling** | Tailwind CSS 3.4 | Design tokens are CSS variables, no runtime |
| **Backend** | Supabase (Postgres, Auth, RLS, Realtime) | No proxy API server, all client-side via supabase-js |
| **Routing** | React Router v7 | Loader/action data patterns, nested layouts |
| **Server State** | TanStack Query v5 | Caching, optimistic updates, background refetch |
| **UI State** | Zustand | Lightweight, no boilerplate |
| **Forms** | React Hook Form + Zod | Performant, typed validation |
| **UI Primitives** | Radix UI | Accessible, headless, composable |
| **Icons** | lucide-react | Clean SVG icon set |
| **Drag & Drop** | @dnd-kit | Kanban board, reordering |
| **Lint** | Biome | Fast, single tool |
| **Unit Tests** | Vitest + Testing Library | React-centric assertions |
| **SQL Tests** | PGlite | Runs the migrations in memory, no Docker |
| **E2E Tests** | Playwright | Uses the Chrome already installed |

> **Why no API server?** Supabase provides Postgres + Auth + RLS at the database
> level. The React app calls Supabase directly. This avoids maintaining a proxy
> API server and lets RLS enforce permissions on every query. If you need server-
> side logic later, use Supabase Edge Functions (Deno) or a separate service.

---

## Project Structure

```
CRM-Tecaa/
├── AGENTS.md                      # ← You are here
├── .vscode/                       # IDE configs (settings, extensions, launch)
│   ├── settings.json
│   ├── extensions.json
│   └── launch.json
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── supabase/
│   ├── config.toml                # Supabase local config
│   └── migrations/
│       └── 0001 … 0006            # Never edit one that is already applied
├── src/
│   ├── main.tsx, App.tsx, app.css # Entry, routes, design tokens
│   ├── routes/                    # One folder per screen (pages only)
│   ├── components/
│   │   ├── ui/                    # Shared primitives (Button, Field, Page, Dialog…)
│   │   ├── shop/                  # Shared by several shop screens (statuses, receipt, scanner…)
│   │   ├── layout/                # Sidebar, Topbar, search, shortcuts
│   │   └── <area>/                # Parts of one screen: till, products, import, restock, contacts…
│   ├── hooks/                     # All queries and mutations (TanStack Query)
│   ├── lib/                       # Pure functions with their tests, PDF, demo, texts (`locales/fr/`)
│   ├── stores/                    # Zustand: open drawer, search, signed-in user
│   ├── types/schema.ts            # Database types
│   └── test/                      # Test setup, in-memory Postgres
│
├── e2e/                           # Playwright tests, one file per area
│
└── .hermes/
    └── plans/                     # Implementation plans
```

---

## Design

**The design is `design/crm/`.** Read `design/crm/README.md` before touching a screen, `GLOSSAIRE.md` before writing
French, and compare with the pictures in `design/crm/apercus/`. `design/prototype` is an older try: ignore it.

In short: white page, 4px gradient line on top, pale grey menu, square corners, 1px lines, no shadows.
Green is money, purple is people (never a button). One green button per screen, one big amount per screen.
A status is always a word on a pale tint. Everything you tap is at least 44px tall.

| What | Where |
|------|-------|
| Colours, fonts, corners | CSS variables in `src/app.css`, named for Tailwind in `tailwind.config.js` |
| Type | `type-amount`, `type-title`, `type-label`, `type-small`, `type-mono`, `data-table` in `src/app.css` |
| Shared components | `src/components/ui/` (`Page`, `PageHeader`, `WithPanel`, `Section`, `TableBox`, `Button`, `Field`, `Segmented`, `Tag`, `StatRow`, `BarChart`…) |
| Statuses, reminders, payment methods | `src/components/shop/` |

Colours are CSS variables, so `bg-error/10` does nothing: use `bg-error-soft`. No hex colours in components.

---

## Key UI Patterns (do not deviate)

### 1. Side drawers, not modals

Entity forms (contact create, deal edit) use a **right-side slide-over panel** (Radix Dialog with `data-[state=open]:animate-in`), **not** a centered modal. It keeps the page visible on the left.
Products, documents and deliveries are full pages. Sales, documents, payments and stock are never optimistic: the database decides.

### 2. Optimistic updates on lists

Changes to customers, companies, leads and tasks must:
1. Update the cache immediately
2. Persist to Supabase
3. Rollback cache on error
4. Invalidate query on settle

```ts
const mutation = useMutation({
  mutationFn: (data) => supabase.from('contacts').insert(data),
  onMutate: async (newContact) => {
    await queryClient.cancelQueries({ queryKey: ['contacts'] });
    const previous = queryClient.getQueryData(['contacts']);
    queryClient.setQueryData(['contacts'], (old) => [...old, newContact]);
    return { previous };
  },
  onError: (err, newContact, context) => {
    queryClient.setQueryData(['contacts'], context.previous);
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['contacts'] }),
});
```

### 3. Keyboard navigation

- `Cmd+K` opens command palette (search contacts, companies, deals + navigate)
- `c` → new contact, `d` → new deal, `t` → new task
- `Escape` closes any open panel/drawer
- Arrow keys navigate table rows
- Tab through forms naturally

---

## Supabase Schema (summary)

Full schema in `supabase/migrations/0001_core_schema.sql`. Key tables:

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `profiles` | Extends auth.users | `full_name`, `role` (admin/manager/member) |
| `companies` | Accounts | `name`, `domain`, `industry`, `owner_id` |
| `contacts` | Individuals | `first_name`, `last_name`, `email`, `company_id`, `status` (active/inactive/lead/archived) |
| `pipeline_stages` | Configurable Kanban columns | `name`, `color`, `position`, `probability` |
| `deals` | Opportunities | `title`, `value`, `stage_id`, `contact_id`, `company_id`, `owner_id` |
| `activities` | Interaction log | `type` (call/email/meeting/note), `subject`, `contact_id`, `due_date` |
| `tasks` | Todo items | `title`, `status`, `priority`, `assignee_id`, `due_date` |

**Access:** the Supabase project is shared with other apps, so the CRM lives in its own `crm`
schema and only accounts listed in `crm.members` can read or write it (`0004_isolate_crm.sql`).
Being signed in to the project is not enough. Never add a trigger on `auth.users` or use `public`.

**Demo:** `/demo` swaps the Supabase client for an in-browser one (`src/lib/demo/`). Any new
query method or join used by a hook must also be supported in `src/lib/demo/client.ts`.

---

## Commands

```bash
npm run dev          # Start dev server (Vite) → http://localhost:5173
npm run build        # Production build
npm run preview      # Preview production build
npm run test         # Vitest (unit + integration)
npx playwright test  # E2E tests
npm run lint         # Lint
# Migrations: apply only the missing ones, one at a time, when the owner asks. Never `db push`: it would replay 0001-0003,
# which write to `public`, shared with other apps.
npx supabase gen types typescript --linked  # Regenerate types from schema
```

---

## What to avoid (anti-patterns)

| ❌ Don't | ✅ Do instead |
|----------|---------------|
| Add inline hex colors | Use theme tokens (`bg-bg-panel`, `text-text-tertiary`) |
| Add shadows, rounded corners or a second green button | Follow `design/crm/README.md` |
| Center modals for forms | Right-side slide-over drawer |
| Wrap every query in try/catch | Use TanStack Query's `onError` |
| Manually manage loading/error | Use TanStack Query's `isLoading`, `isError` |
| Call `supabase.auth` in components | Wrap in `use-auth` hook |
| Use `any` or `as any` | Generate proper types from Supabase schema |
| Shadow DOM or CSS-in-JS | Tailwind classes with `cn()` merge |

---

## IDE Setup

This project includes VS Code / Antigravity configs in `.vscode/`:

| File | Purpose |
|------|---------|
| `.vscode/settings.json` | Format on save with Biome, Tailwind intellisense, font preferences |
| `.vscode/extensions.json` | Recommended extensions (Biome, Tailwind, Copilot, GitLens, etc.) |
| `.vscode/launch.json` | Debug configs for Chrome (dev server) and Vitest |

**When you open the project for the first time:**
1. Accept the prompt to install recommended extensions
2. Make sure `node_modules` exists (`npm install`)
3. Set your Supabase env vars in a `.env` file (see Phase 1)

---

## Implementation Status

_This section is updated as work progresses._

- [x] Phase 0: Scaffold & Design Foundation — Completed (2026-08-16)
- [x] Phase 1: Auth & Supabase Setup — Completed (2026-09-03)
- [x] Phase 2: Contacts Module — Completed (2026-09-03)
- [x] Phase 3: Companies Module — Completed (2026-09-03)
- [x] Phase 4: Pipeline (Deals) Module — Completed (2026-09-03)
- [x] Phase 5: Activities Module — Completed (2026-09-03)
- [x] Phase 6: Tasks Module — Completed (2026-09-03)
- [x] Phase 7: Dashboard Module — Completed (2026-09-03)
- [x] Phase 8: Command Palette & Polish — Completed (2026-09-04)
- [x] Phase 9: Settings & Admin — Completed (2026-09-03)
- [x] Phase 10: Testing & Hardening — Completed (2026-09-04)
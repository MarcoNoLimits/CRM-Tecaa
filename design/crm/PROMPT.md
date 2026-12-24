# Prompt for Claude Code

Open Claude Code in `C:\GitHub\CRM-Tecaa` and paste everything below the line.

---

Rebuild the look and the missing features of this CRM to match the approved design in `design/crm/`. Swarm it: use as many subagents in parallel as you can, whenever the work can be split.

## Read first

1. `design/crm/README.md`: principles, components, which screen is which route, and what wins when the design and the app differ.
2. `design/crm/GLOSSAIRE.md` and `design/crm/tokens.css`.
3. `AGENTS.md` and `docs/PLAN.md`: the stack and the data rules still apply.
4. The pictures in `design/crm/apercus/`, then the code of each screen in `design/crm/screens/` when you build it.

`design/crm/` replaces the "Design System Tokens" and "Key UI Patterns" 1 and 2 in `AGENTS.md` (dark theme, indigo, Inter, rounded corners, "do not deviate"), and `design/prototype`. The owner decided this. Don't mix the looks, and don't delete the prototype.

## Limits

- Work on a new branch `design-crm`. **Never push to `main`: it publishes crm.tecaa.xyz.** No deploy either. The owner merges.
- Don't apply anything to Supabase, and don't change any project setting there. It is shared with his other apps. Write migrations as files and test them locally if you can.
- Don't read, print or change the `.env` files.
- Commits carry no Claude attribution.
- Keep the stack. Before adding a dependency, check whether the existing ones or a few lines do the job.
- Nothing beyond the design: no loyalty cards, no extra settings.
- Selling without internet comes later, as an installable web app (PWA). Don't build it now. Only keep the door open: every sale goes through one function, and a document can be created with an id made in the browser, so sending the same sale twice never records it twice. List it as a next step in `docs/PLAN.md`.
- If files change that no agent of yours touched, another session is working here: stop and tell the owner.

## Step 1: foundation (you alone, before any subagent)

Run `npm ci`, the build, the unit tests, lint and Playwright, and note what already fails. Add `design` to the ignored folders in `biome.json`. Then:

1. **Theme**: put `tokens.css` into `src/app.css`, add the new names to `tailwind.config.js` (this is Tailwind 3.4, whatever `AGENTS.md` says), change the fonts in `index.html`. Keep the print rules for receipts.
2. **Components** in `src/components/ui/`: restyle the existing ones and add `Tag`, `Segmented`, `Field`, `AmountUnitInput` (% or FCFA), `StatRow`, `PersonBadge`, `BarChart` and `PageHeader`. White text on green (`on-accent`) everywhere: today's buttons use `text-text-primary`, which becomes black. Replace the hourglass emoji in `Button` with a real spinner.
3. **Frame**: the gradient line, menu, top bar and phone bottom bar. Menu order: Aujourd'hui, Vendre, Produits, Factures, Clients, Prospects, Réappro, Rapports. Companies, tasks, activities and settings stay reachable in a quieter group below.
4. **Routes**: add `/products/new`, `/products/:id`, `/products/import`, `/restock` and `/reports`, each with an empty page, so no subagent has to edit `App.tsx`.
5. **Data contract**: write `supabase/migrations/0006_*.sql` (additions only, same style, security and org rules as `0005_shop.sql`), the types in `src/types/schema.ts`, and the same behaviour in `src/lib/demo/`. It has to cover:
   - products: a `reference`, unique in the shop and created automatically when empty (`RIZ-001`, `RIZ-002`), brand, unit, supplier
   - document lines: the normal price, the price used, a discount in % or money, and the reference as it was that day
   - customers and companies: payment delay, credit limit, usual discount
   - suppliers and deliveries, with one function that adds stock and updates buying and selling prices together
   - closing the day: opening cash, cash taken out, counted cash, difference
   - importing products in one call that either saves everything or nothing, and can be undone while the products are unused
   - totals for the reports screen
   
   Every total, limit and stock change is decided in the SQL functions, never only on screen.
6. **French**: split `src/lib/locales/fr.ts` into one file per area, merged by `fr.ts`, so subagents don't fight over it. Keep its test working. Correct existing texts to match the glossary. Every text still goes through `t()` with an English key.

Commit. Everything must build before step 2.

## Step 2: build the screens (swarm)

One subagent per line, all at the same time, each in its own git worktree or strictly inside its own files. Give each one its design screens and pictures, the README, the glossary, the data contract and the files it owns.

| Agent | Builds | Design |
|---|---|---|
| 1 | Dashboard with both charts | `Today` |
| 2 | Till, scanning, payment, WhatsApp receipt, on computer and phone | `Sell`, `PhoneScan`, `PhoneReceipt` |
| 3 | Product list, new product, product page with stock history | `Products`, `ProductNew`, `ProductDetail` |
| 4 | Import from Excel, CSV, paste or an empty table | `ProductImport`, `ProductImportCheck` |
| 5 | Document list and document page, part payments | `Invoices`, `InvoiceDetail` |
| 6 | New document: prices, discounts, limits | `InvoiceNew` |
| 7 | PDF and printed receipt, with the discounts and the TVA line | `InvoiceDetail` |
| 8 | Customers, a customer's page, companies | `Customers` |
| 9 | Leads, tasks, activities | `Leads` |
| 10 | Restock and suppliers | `Restock` |
| 11 | Reports and closing the day | `Reports` |
| 12 | Login, settings, command palette, drawers, dialogs, empty and loading states | `Components` |

Rules for every subagent:

- Rebuild the design with the shared components and Tailwind tokens. No hex colours in components, and no copying of the design's inline styles or `_runtime.js`.
- Real data through the hooks. The design's names and amounts are examples; the demo gets its own.
- Cover loading, empty, error and long-text cases, and both 1360px and 390px widths.
- A shared component or the data contract needs a change? Report it to you. Don't edit it.
- Finish with tests for the logic, and screenshots compared with `design/crm/apercus/`.

For agent 4: `design/crm/screens/ProductImport.html` holds a working reader (`.xlsx` without a library, CSV with `;` `,` or tab, UTF-8 or Windows-1252, column recognition, duplicates, barcodes broken by Excel). Move it into typed, tested functions in `src/lib/import.ts`. Existing products get a new price or stay as they are; their stock doesn't change. Nothing is saved before the shopkeeper confirms.

## Step 3: the rest of the documents

After step 2 works: customer orders, transport notes (vehicle and route), one invoice for several delivery notes, and serial numbers for phones and computers. Split them between subagents the same way.

## Step 4: check (a second swarm, with fresh subagents)

Reviewers who built nothing, in parallel:

1. **Looks**: each screen beside its picture, at 1360px and 390px. List every difference.
2. **Money**: discounts, rounding, TVA inside the price, part payments, credit limit, stock after each document. The SQL and the demo must give the same results.
3. **French**: no English left, glossary respected, nothing cut off. Then English too.
4. **Access**: keyboard only, visible focus, labels, contrast, 44px targets.
5. **Security**: one shop can never read or change another's data, including through the new functions.
6. **Leftovers**: dark theme colours, unused code, hardcoded colours, dead buttons.

Fix what they find, then check again.

## Done when

- The build, unit tests, lint and Playwright pass, with new tests for import, discounts, restock and closing the day.
- `/demo` shows every screen with a full sample shop in FCFA, and every visible button does something.
- `AGENTS.md` describes the new design and points to `design/crm/`, and `docs/PLAN.md` says what is done and what is next.
- Everything is committed on `design-crm`, not pushed to `main`.

Then tell the owner, in plain words: what to look at in `/demo`, what is not finished, and which steps need him (applying the migrations, merging).

If something isn't covered here, choose the simplest option that fits the design and mention it at the end. Ask only when a wrong guess would lose data or cost money.

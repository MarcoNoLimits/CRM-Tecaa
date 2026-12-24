# Task Plan — backend-scaling

> Goal: Raise the CRM-Tecaa backend's ceiling (Supabase DB, API call patterns, architecture) in the verified order: queries → indexes → tier → compute → replicas → edge.
> Deliverable driving this plan: `C:\Users\ahmed\Documents\Hermes-Workspace\CRM-Tecaa\BACKEND-SCALING-ROADMAP.md`

## Phases

- [ ] **1. Migration 0004 — performance indexes**
  - Acceptance: index block from roadmap §2.4 applied via `supabase db push`; `explain analyze` shows index scans on the 3 busiest list queries.
  - [ ] Write `supabase/migrations/0004_performance_indexes.sql` (CONCURRENTLY + partials + pg_trgm)
  - [ ] `npx supabase db push`, capture output in progress.md
  - [ ] Verify with EXPLAIN on contacts search / deals by owner / tasks due list
- [ ] **2. Hooks refactor — kill N+1, add projection + keyset**
  - Acceptance: `use-contacts`, `use-deals`, `use-companies` use nested selects / `.in()` batching; no `select('*')`; list queries use `.range()`/cursor + `count: 'planned'` where >10k.
  - [ ] Audit hooks + command palette queries for `.map(async` loop pattern
  - [ ] Rewrite list queries with embedding; verify call count via pg_stat_statements delta
- [ ] **3. RPC `dashboard_snapshot`**
  - Acceptance: dashboard renders from one `sb.rpc()` call; function declared `security invoker`.
  - [ ] Write function + restrict GRANT EXECUTE
  - [ ] Swap dashboard hooks; verify RLS still applies (non-owner sees own scope)
- [ ] **4. Tier decision gate (finance)**
  - Acceptance: explicit go/no-go on Pro ($25/mo) with trigger metrics (DB>400MB, MAU>40k, realtime>200, pause risk).
- [ ] **5. Realtime v2 (Kanban) — per roadmap §4.1**
  - Acceptance: filtered postgres_changes channels (never wildcard), RLS on realtime.messages, idempotent reconnect.
- [ ] **6. Scale gates** — read replicas (Small+), PITR (>4GB), Edge Function invites (Phase 9).

## Constraints / tradeoffs

- Keep pure Supabase + RLS. No proxy API server.
- service_role only server-side (Edge Functions), never in browser.
- Zero-downtime index builds (`CONCURRENTLY`) once prod matters.
- org_id nullable column: add NOW if multi-tenancy is plausible (cheap vs. retrofitting RLS later).

## Definition of done

- Every checkbox ticked with real output (build/push/explain) in progress.md.
- Roadmap doc updated where decisions change it.
- No open assumptions in findings.md.
# Findings — backend-scaling

> Append-only. Chronological discoveries, research results, decisions, corrections.

## 2026-09-20 (research session)

### Current-state audit (verified by reading migrations)
- `0001_core_schema.sql`, `0002_crm_dedicated_schema.sql`, `0003_setup_and_seed_test_user.sql` exist. **No 0004.**
- **Gap found:** `0002` creates all tables but drops every performance index from the master plan's `0001` draft (only `contacts.email` UNIQUE survives). Sequential scans on name search, owner/stage/assignee/due lists.
- Client: `src/lib/supabase.ts` uses `createClient` with `db: { schema: 'crm' }` — dedicated schema wired correctly.

### Tier limits (verified from supabase.com/pricing, extracted)
- Free: 500MB DB, 50k MAU, 5GB egress, 200 realtime conns, **paused after 1 week inactivity**, 2 projects, no backups.
- Pro $25/mo: 8GB DB (+$0.125/GB), 100k MAU, 250GB egress, 500 realtime conns, daily backups 7d, $10/mo compute credit (≈ one Micro free), no pause.
- Team $599/mo: SOC2/ISO27001, SSO, 14d backups, 28d logs. Enterprise: PrivateLink, SLAs, custom.
- Compute add-ons (per project): Micro $10 (1GB, 60 direct/200 pooler) → Small $15 (2GB, 90/400) → Medium $60 (4GB) → Large $110 (8GB dedicated) → XL $210 (16GB) → 2XL $410 (32GB) → 16XL $3,730 (256GB, 500 direct/12000 pooler). Read replicas need ≥ Small; ≤2 replicas below XL, ≤5 on XL+.

### API patterns (verified PostgREST + community + supabase docs)
- PostgREST default cap 1,000 rows; keyset > offset beyond ~10k; `count=planned` > `exact` on big lists; nested `select()` embedding kills N+1 (needs FK — present); `.in()` batch is the no-join fallback; RPC for aggregates with `security invoker` + restricted GRANT EXECUTE (RPC ≠ authz boundary).
- N+1 detection: `pg_stat_statements` `calls` delta before/after one page load; never `.map(async …)`.

### Realtime (v2 — Kanban): singular production risk
- Postgres Changes = WAL CDC, 50–200ms, for persisted data; Broadcast <50ms for ephemeral; Presence CRDT for online state.
- **Never** `table: '*'`/`event: '*'` wildcard; always `filter:` server-side; RLS on realtime.messages (Realtime is NOT a security boundary); Pro ≈500 concurrent conns, ~100 msg/s/channel silent throttle; idempotent + gap-fill on reconnect; high-write tables (activity log 1k+/s) should NOT go realtime.

### Edge Functions
- Limits: 150s wall-clock Free / 400s paid, **2s CPU/request**, 256MB mem, 20MB bundle; 100 fns Free / 1000 Pro. For Phase 9 invites/webhooks/admin via service_role server-side only.

### Decisions
- **Keep pure Supabase + RLS, no proxy server.** Proxy only adds deploy surface + pool exhaustion at this scale.
- Execution order: queries → indexes (0004) → Pro tier → compute → replicas → Edge. Not reverse.
- org_id nullable + index now IF multi-tenancy plausible (retrofit is expensive: every policy + hook).

## Open questions
- [ ] Multi-tenancy confirmed or dropped? (decides whether org_id goes into 0004)
- [ ] Any deployment target (Vercel/Netlify/Cloudflare) that would change pooler strategy? (supabase-js direct works from all; SSR variant needs @supabase/ssr cookie handling already installed)

_(keep appending below — oldest at top, newest at bottom)_
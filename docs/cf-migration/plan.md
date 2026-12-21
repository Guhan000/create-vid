# Supabase → Cloudflare (D1 + auth) migration plan

- **Status:** plan approved 2026-12-20 (decisions in §7). Phase 0 done 2026-12-20 (results in §9). Phase 1 done 2026-12-20 (`docs/cf-migration/phase1-data-layer.md`). Phase 2 done 2026-12-20 (`docs/cf-migration/phase2-d1-schema.md`). Phase 3 done 2026-12-20 (`docs/cf-migration/phase3-d1-services.md`). Phase 3b done 2026-12-20 (`docs/cf-migration/phase3b-d1-client.md`). Phases 4 + 5 done together 2026-12-20 (`docs/cf-migration/phase4-5-auth-workers.md`). Phases 5b + 6 done 2026-12-20 (`docs/cf-migration/phase5b-6-bridge-copy.md`). Phases 7 + 8 run by the owner 2026-12-20 (prod rehearsal VERIFY OK; export fixed afterwards to read Google sign-ins per user). Cutover prepared 2026-12-20: maintenance switch, `production-d1` configs, **`docs/cf-migration/cutover-runbook.md`** (Phases 9–10, owner runs). Staging with videos + Dodo test payments added 2026-12-21: **`docs/cf-migration/staging-runbook.md`** (owner runs; thumbs up → cutover). **Staging passed and production CUT OVER to D1 on 2026-12-21.** Day-to-day: **`docs/cf-migration/after-cutover.md`** (deploys, `npm run prod:health`, logs, data, 30-day plan). Next: Part D after the bridge date (~2027-01-21).
- **Branch:** `cf-migration`, cut from `main` at `0a9c805`. `revamp-v1` (Studio) is dropped and not used.
- **Goal:** move the database and login of the **current app, as it is**, from Supabase to Cloudflare. Same features, same pages, same video pipeline, same billing. Only where data lives and how login works change.
- **Rule:** `main` stays untouched until the cutover. Every step has a way back.

---

## 1. Is it possible? Yes.

What `main` uses from Supabase today (scanned 2026-12-20):

| Thing | Count | Notes |
|---|---|---|
| Tables | 21 | all in `public`, RLS on |
| SQL functions | 29 | credits, billing, scheduling, rate limits, queue, signup |
| Triggers | 9 | credit finalize + queue clear on `video_generations`, 2 on `auth.users`, 5 `updated_at` |
| Row/advisory locks | 25 | inside the credit and billing functions |
| `.from()` queries | ~200 | 69 `video_generations`, 46 `social_accounts`, 28 `scheduled_post_targets` |
| `.rpc()` calls | 26 | 18 functions |
| Auth calls | ~60 | `getUser` ×50, email **magic link** (`signInWithOtp` + `/auth/callback`), Google OAuth, `getClaims`, `signOut` |
| Files touching Supabase | 104 | 39 use the service-role admin client |
| Workers touching the DB | 4 | app, `video-executor`, `social-scheduler`, `credit-scheduler` (+ Inngest fallback via the same lib code) |
| Storage / Realtime / Supabase cron | **none** | media is already on R2 |

What makes it easier:
- **No passwords.** Login is an email magic link or Google, so there are no password hashes to move.
- **The browser only uses auth.** No client component reads tables directly, so all data access is server-side and can be swapped in one place.
- **Dodo webhook URL doesn't change.** It's on creatvid.com, so the Dodo dashboard needs no change.
- **Small data.** Well within D1 limits (10 GB per database).

## 2. Target stack

| Today | After |
|---|---|
| Supabase Postgres (Seoul) | **Cloudflare D1**, location hint near US users (most payers are US) |
| SQL functions + row locks | TypeScript services using **atomic D1 batches** with conditional updates and idempotency keys (D1 has no interactive transactions). Per-user credit writes are serialised so two requests can't double-spend |
| Triggers | explicit calls in the code paths that today fire them |
| RLS (27 policies) | every query goes through `lib/db/*` repositories that always filter by `user_id`; a lint rule blocks raw DB access elsewhere; one test per old policy |
| Supabase Auth (magic link + Google) | **Better Auth** on the Worker + D1: **magic-link plugin** + Google provider; same login screens and the same "check your inbox" flow |
| Magic-link emails sent by Supabase | **Cloudflare Email Service** from a creatvid.com sender with SPF/DKIM/DMARC |
| `@supabase/ssr` cookies + `middleware.ts` | Better Auth session cookie, checked in `middleware.ts` (cookie cache, no DB hit per request) |

Users' **UUIDs stay the same**, so R2 keys, Dodo customer links, PostHog identities and affiliate records keep working.

## 3. How users and subscribers are protected

1. **Switch, not rewrite.** A build setting `DB_BACKEND=supabase|d1` picks the backend. Until cutover it's `supabase` everywhere, so the code behaves exactly as today.
2. **1:1 proof before prod.** A rehearsal copies a read-only prod export into a throwaway D1 and checks, per user: credit balance, subscription status/plan/period, paid terms, top-ups, video count, scheduled posts. All must match exactly.
3. **No forced logout (Phase 5b, approved).** For 30 days after cutover, a user who still has a Supabase session cookie is signed into Better Auth silently on their next visit (we verify the old session against Supabase, which stays online read-only). Without it, everyone would have to sign in once more.
4. **Short maintenance window.** New videos and posts are paused, running jobs finish, then the final copy runs. Dodo retries webhooks, so none are lost.
5. **Rollback.** Flip `DB_BACKEND` back to `supabase` and redeploy. Supabase prod is kept, read-only, for 30 days. A reverse-copy script for the few rows written after cutover exists before cutover day.

## 4. Environments

| Env | Database | Auth | Used for |
|---|---|---|---|
| Test | in-memory D1 | Better Auth on that D1 | `npm run test:db` (no network) |
| Local | local D1 file (`.wrangler/state`) | same | `next dev`, mock providers |
| **Dev** | remote D1 **`creatvid-db-dev`** | Better Auth, dev Google client | copy of dev Supabase (`wveqbhineexcwylwsodj`) |
| Staging | `creatvid-db-dev` + a staging Worker | same | Workers runtime + speed check before prod |
| **Prod** | remote D1 **`creatvid-db-prod`** (created in Phase 9) | Better Auth, prod Google client | copy of prod Supabase (`bpolmuszasplpzaadnjr`) at cutover |

New database names, so nothing gets mixed with the old Studio `creatvid-dev`. `wrangler.jsonc` (prod) gets no D1 binding until cutover.

## 5. Phases

Ask before each phase. Each one ends green on `npm run build`, lint and the existing test suites.

| # | Phase | Changes to behaviour | Done when |
|---|---|---|---|
| **0** | **Prep:** owner runs `docs/cf-migration/phase0-check.sql` (read-only, aggregates only) on dev and prod; `scripts/cf-migration/phase0-compare.mjs` compares each with the schema the 56 migrations build locally (PGlite, `phase0-expected.mjs`); sizes, auth providers, active sessions, running jobs | none | dev + prod match the migrations (or every difference is listed and handled), decisions made |
| **1** | **Data layer on Supabase:** move all ~200 `.from()` and 26 `.rpc()` calls behind `lib/db/*` repositories (videos, social, schedule, billing, credits, affiliate, tools). Still Supabase underneath, same queries | **none** (pure refactor) | all suites pass, no raw Supabase calls outside `lib/db` |
| **2** | **D1 schema:** 21 tables in SQLite (uuid→text, timestamptz→ISO text, jsonb→JSON text, checks and unique keys kept), migrations in `db/migrations`, owner-scoping tests | none (not wired) | schema tests pass in memory |
| **3** | **D1 services:** port the 29 functions + 9 triggers to TypeScript D1 repositories: credits (reserve/finalize/refund/refresh/grant/revoke), billing (checkout, upgrade, paid term, reversal, sync, access, top-ups), scheduling, rate limits, queue state. **Same fixtures run against both backends and must give identical results**, plus double-submit, duplicate-webhook and failed-render tests | none (flag off) | parity tests pass |
| **3b** | **D1 for the rest of `lib/db`:** a supabase-js client answered by D1 (`createD1Client`, a PostgREST subset in `lib/db/d1/rest.ts`), so every `lib/db` function runs on D1 unchanged, with row-level security from the Postgres grants and policies; `getDbBackend()` reads `DB_BACKEND` | none (flag off) | all 111 `lib/db` functions give the same results on both backends |
| **4** ✅ | **Auth:** one `lib/auth/session.ts` (`getUser`, `requireUser`) replacing the ~60 call sites; Better Auth with magic link + Google on D1; middleware + `/auth/callback` + `/auth/verify` + login popup work on both backends; email sender | none (flag off) | login works on local D1 with flag on, Supabase login unchanged with flag off |
| **5** ✅ | **Workers:** D1 bindings for `video-executor`, `social-scheduler`, `credit-scheduler` and the app in **dev configs only**; Inngest fallback uses the same repos | none in prod | dev Workers run on dev D1 |
| **5b** ✅ | **Session bridge** (approved): silent Supabase-session → Better Auth sign-in for 30 days | none (flag off) | tested on dev |
| **6** ✅ | **Copy tools:** `export` (read-only from Supabase) → `import` (D1) → `verify` (row counts + per-user balances/subscriptions/videos). Run dev Supabase → `creatvid-db-dev` | none | dev verify shows 1:1 |
| **7** (owner, runbook ready) | **Full dev test on staging** (owner checklist): magic link + Google login, new signup, Dodo test checkout, upgrade, top-up, renewal/refund webhooks, every video mode incl. failure → refund, scheduling on all 5 platforms, affiliate, free tools rate limits, account delete | none in prod | checklist all green, speed ≥ today |
| **8** (owner, runbook ready) | **Prod rehearsal:** read-only prod export → throwaway D1 → verify 1:1; time the copy to size the maintenance window | none | 1:1 match, window known |
| **9** | **Pre-cutover setup** (owner): create `creatvid-db-prod`, email sender domain (SPF/DKIM/DMARC), prod Google redirect URI for Better Auth, prod secrets, Cloudflare build var `DB_BACKEND`; draft subscriber email (optional) | none | all set, cutover runbook approved |
| **10** | **Cutover** (owner runs the runbook): maintenance banner → pause new videos/posts → let running jobs finish → final export/import/verify → merge `cf-migration` to `main` with `DB_BACKEND=d1` → deploy the 4 Workers → smoke test → reopen | **the switch** | live on D1, smoke test green |
| **11** | **After:** watch errors/credits/webhooks for 7 days; keep Supabase read-only 30 days; then remove Supabase code and deps | cleanup | Supabase retired |

Phases 1–8 are all on `cf-migration`. Nothing reaches users until Phase 10.

## 6. Risks and how they're handled

| Risk | Handling |
|---|---|
| Credits double-spent or lost | atomic conditional batches + idempotency keys + per-user serialisation; parity tests vs Supabase; per-user 1:1 check in rehearsal and at cutover |
| Magic-link emails go to spam | sender domain warmed and tested in Phase 9 before cutover; Google login as backup |
| `main` keeps changing during the work | merge `main` into `cf-migration` often; after Phase 1 any new DB query on `main` must go through `lib/db` (I'll flag it) |
| Running video jobs during cutover | pause new jobs and drain before the final copy |
| Webhooks during maintenance | Dodo retries; processed idempotently after reopening |
| Something breaks after cutover | flip `DB_BACKEND` back, redeploy; reverse-copy script for rows written since cutover |
| Performance | D1 near US users should beat Seoul Postgres; checked on staging in Phase 7 |
| `video_generations` near D1's limits: 100 columns, 100 bound parameters per statement (90 columns today) | new fields beyond 5 more go into a JSON column or side table; schema test fails past 95 columns |
| D1 limits SQLite doesn't have (LIKE/GLOB patterns ≤ 50 bytes) | schema test checks them; the lib/db parity test runs on workerd's D1, which enforces them |
| A new Supabase migration on `main` drifts from D1 | `npm run test:cf-migration` fails until `generate-d1-schema.mjs` is re-run; the generator refuses checks/triggers it can't translate |

## 7. Decisions (owner, 2026-12-20)

1. **Session bridge (5b): yes.** Keep everyone logged in.
2. **Email sender: Cloudflare Email Service.**
3. **D1 location: US.**
4. **Subscriber email: later.** Decide closer to cutover.

## 8. Who does what

- **Claude:** all code, schema, tests, copy scripts, runbooks, check SQL.
- **Owner:** anything touching real providers or secrets: create D1 databases, apply D1 migrations to dev/prod, run exports against Supabase, set secrets/build vars, deploy Workers, Dodo/Google/email dashboard changes, and the cutover. (Claude's permissions block these, so each step comes with the exact command to run.)

## 9. Phase 0 results (2026-12-20)

Ran `phase0-check.sql` on dev and prod and compared both with the migrations (`phase0-compare.mjs`).

**Schema: both match the 56 migrations.** Every table, column, constraint, index, RLS policy, function body and trigger is the same. Leftovers:

| Where | Leftover | Effect on the migration |
|---|---|---|
| dev + prod | `rls_auto_enable()` | Supabase's own helper, not ours. Not ported |
| prod | `set_video_job_updated_at()` | unused (no trigger, no column). Not ported |
| dev | trigger `on_auth_user_created_credit_grant` still on | dev still gives welcome credits to new users; prod doesn't (stopped by `20261022120000`). Not ported. To make dev behave like prod, run on dev only: `drop trigger if exists on_auth_user_created_credit_grant on auth.users;` |

**Size: tiny.** Prod database 19 MB, largest row 17 KB (D1 limit is 2 MB per row, 10 GB per database). The copy takes seconds, so the maintenance window depends on waiting for running jobs to finish, not on the copy.

| Prod | Count |
|---|---|
| users | 769 (655 email confirmed, 114 never confirmed) |
| identities | 455 Google, 339 email; 25 users have both |
| sessions | 586 not expired, 263 used in the last 30 days, which is what the session bridge has to cover |
| credit accounts | 618; 44 with a balance; total 27,770 credits |
| users with no credit account | 151 (no row means 0 credits; the D1 code must treat it the same way) |
| subscriptions | 8 active, 2 on hold, 6 failed, 4 cancelled |
| videos | 119 (95 completed, 24 failed, 0 running) |
| scheduled posts | 41; 10 connected social accounts (4 YouTube, 3 TikTok, 2 Instagram, 1 Threads) |
| password, MFA, phone, anonymous users | none used (312 rows carry a password hash that Supabase set; the app has never had password login, so nothing to move) |
| Storage, pg_cron, views, enums | none |

**What this means for later phases:**
- **Import (Phase 6):** keep the same user ids. Unconfirmed users get `emailVerified = false` and become verified on their first magic-link login. Users with both Google and email become one Better Auth user with two linked accounts. Users without a credit account get no row (0 credits), same as today.
- **Parity tests (Phase 3):** include a user with no credit account, an on-hold subscription and a failed subscription.
- **Session bridge (5b):** about 263 recently active people would otherwise be logged out.

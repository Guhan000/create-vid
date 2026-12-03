# M0: Supabase → Cloudflare migration inventory and plan

- **Status:** draft for owner review, 2026-12-03. No code yet.
- **Decisions this rests on:** full Cloudflare (option B); **Classic modes are retired at cutover** (not ported).
- **Sources:** `supabase/migrations/*.sql` (56 files) and a code scan of `app/`, `lib/`, `workers/`, `inngest/`, `middleware.ts`.
- **Limits of this inventory:** prod schema state wasn't read (no DB access). Before M1 the owner runs the check SQL in §9 to confirm prod matches the migrations.

---

## 1. Inventory at a glance

| Thing | Count | Notes |
|---|---|---|
| Tables | 21 (`public.*`) | all with RLS enabled |
| plpgsql functions | 29 | credits, billing, scheduling, rate limits, queue, signup |
| Triggers | 9 | 3 business (credit finalize, queue clear, new-user), 4 `updated_at`, 2 on `auth.users` |
| RLS policies | 27 | on 13 tables |
| Row locks / advisory locks | ~25 | `for update` / `pg_advisory*` inside the credit and billing functions |
| `.from("…")` queries in code | 203 | 69 on `video_generations`, 46 on `social_accounts` |
| `.rpc("…")` calls | 26 | 18 distinct functions |
| Auth calls | ~60 | `getUser` ×50, `signInWithOtp`, `verifyOtp`, `signInWithOAuth` (Google), `exchangeCodeForSession`, `getClaims`, `signOut`, `onAuthStateChange` |
| Supabase Storage / Realtime / cron / views / enums | **none** | R2 already holds the media; nothing to move there |

**Good news:**
- **Login is email one-time code + Google only. There are no passwords**, so no password hashes need moving.
- No storage, realtime or cron to replace.

---

## 2. Tables: port, rewrite or drop

| Table | Used by | Decision | D1 notes |
|---|---|---|---|
| `profiles` | auth/profile, PostHog identity | **Port** → merge into Better Auth `user` (+ `user_profile` extras) | keep the **same user UUIDs** so R2 keys and foreign keys stay valid |
| `credit_accounts` | credits | **Port** | balance row; changed only through the credit service (§4) |
| `credit_periods` | credits | **Port** | |
| `credit_transactions` | credits, history | **Port** | append-only ledger, unique idempotency key |
| `billing_customers` | Dodo | **Port** | |
| `billing_subscriptions` | Dodo, access | **Port** | |
| `billing_paid_terms` | credits per paid term | **Port** | |
| `billing_plan_changes` | upgrades | **Port** | |
| `billing_checkout_attempts` | checkout | **Port** | |
| `billing_payment_reversals` | refunds/chargebacks | **Port** | |
| `billing_topups` | top-ups | **Port** | |
| `billing_webhook_events` | Dodo webhook idempotency | **Port** | unique event id |
| `referral_attributions` | Affonso affiliate | **Port** | |
| `social_accounts` | auto-post (5 platforms) | **Port** | holds OAuth tokens. M1 checks whether they're encrypted at rest; if not, encrypt in D1 (AES-GCM, key in a Worker secret) |
| `scheduled_posts` | scheduler | **Port** | |
| `scheduled_post_targets` | scheduler | **Port** | |
| `tool_rate_limits` | free SEO tools | **Rewrite** → Workers Rate Limiting binding or a small DO; table dropped | |
| `video_generations` | every mode, history, queue | **Split:** finished rows → **`legacy_videos`** (read-only, so the Library keeps old videos playable/downloadable); live job logic is **replaced** by Studio's `renders` + `studio_*` tables | the 69 queries go away with Classic; Studio has its own model |
| `video_generation_jobs` | provider job tracking | **Rewrite** as `render_jobs` (provider, model, external id, cost, status) for the provider layer | |
| `video_asset_reviews` | asset QA gates (scene images) | **Drop** with Classic; Studio quality checks get their own table if needed | |
| `product_references` | UGC product | **Drop** (Classic). Product images can be re-added later as cast "product" items | |

**New Studio tables** (from `studio-pivot-guide.md` §3) are created directly in D1:
- `studio_presets`, `studio_projects`, `studio_series_bible`, `studio_cast`, `studio_episodes`, `studio_shots`, `studio_shot_versions`, `studio_timeline`, `studio_release_plan`
- Plus `custom_voices`, `renders`, `render_jobs`, `api_keys`, `mcp_clients`.

---

## 3. Functions: where each one goes

All of them become TypeScript in `lib/db` repositories or services. "Service" means it runs inside the per-user credit Durable Object (§4).

| Area | Functions | New home |
|---|---|---|
| **Credits** | `reserve_generation_credits`, `create_generation_with_credits`, `finalize_generation_credits`, `refund_generation_credits`, `refresh_credit_account`, `refresh_due_credit_accounts`, `grant_topup_credits`, `record_paid_credit_term`, `revoke_paid_credit_term` | **CreditLedger DO** (hold → charge → refund) + a cron Worker for `refresh_due` |
| **Billing** | `begin_billing_checkout`, `begin_subscription_upgrade`, `begin_topup_checkout`, `apply_provider_paid_term`, `apply_paid_subscription_upgrade`, `apply_native_subscription_upgrade`, `sync_billing_subscription`, `record_subscription_payment_state`, `reverse_provider_payment`, `get_billing_access`, `get_topup_state`, `billing_plan_credits`, `billing_plan_price_cents` | `lib/billing/*` services; credit side effects call the CreditLedger DO; plan prices and credits become TS constants (they already mirror `lib/billing/credits.ts`) |
| **Scheduling** | `create_scheduled_post_with_targets`, `recompute_scheduled_post_status` | `lib/social/schedule-repo.ts` (D1 batch) |
| **Rate limits** | `consume_tool_rate_limits` | Workers Rate Limiting binding |
| **Queue** | `clear_video_generation_queue_state` | dropped (Studio queue lives in the capacity DO / Workflows) |
| **Signup** | `handle_new_user`, `grant_new_user_welcome_credits` | Better Auth `databaseHooks.user.create` → profile row. **Welcome credits dropped** (no free tier) |
| **Util** | `set_updated_at` | repository layer sets `updated_at` |

**Triggers:**
- `video_generation_finalize_credits` → the explicit `finalize` call when a render completes.
- `video_generations_clear_queue_state` → dropped.
- The two on `auth.users` → Better Auth hooks.
- The four `updated_at` triggers → the repository layer.

---

## 4. Credits without Postgres row locks

Today the credit functions lock rows (`for update`) to stop double-spending. D1 has atomic **batches** but no interactive transactions. So:

- **CreditLedger Durable Object, one per user** (`idFromName(userId)`). A DO handles one request at a time, which gives the same "one writer per user" guarantee the row lock gave.
- Inside the DO, every operation is **one D1 batch** (atomic): insert a ledger row with a unique idempotency key, then a conditional balance update (`… WHERE balance >= :amount`). If the condition fails, nothing is written.
- **Operations:** `hold(amount, key)`, `capture(holdId)`, `release(holdId)`, `grant(amount, source, key)`, `revoke(termId)`, `refresh(period)`.
- **Proof before cutover:** replay a production export of `credit_transactions` through the new ledger in dev, and require **every user's balance to match 1:1**. Property tests cover double-submit, a failure mid-render, a webhook arriving twice, and refunds.

---

## 5. Access rules (27 RLS policies → app-layer)

- There's no RLS in D1. **All data access goes through `lib/db` repositories, and every user-scoped function takes `userId` and adds `WHERE user_id = ?`.**
- An ESLint rule forbids importing the D1 binding outside `lib/db/**` and the workers.
- Each of the 27 policies maps to one repository function. M1 writes a test per policy: user A can't read or write user B's rows.
- Admin/internal routes use a separate `lib/db/admin` module behind `app/api/internal` auth.

---

## 6. Auth: Supabase → Better Auth on Workers + D1

| Today | New |
|---|---|
| Email one-time code (`signInWithOtp` / `verifyOtp`), emails sent by Supabase | Better Auth **email OTP plugin**; emails through **Cloudflare Email Service** (or Resend). SPF/DKIM set up by the owner |
| Google OAuth (`signInWithOAuth`, `/auth/callback`) | Better Auth Google provider. Same Google client, with the redirect URI updated by the owner |
| `@supabase/ssr` cookies + `middleware.ts` refresh | Better Auth session cookie; `middleware.ts` checks the session (cookie cache, no DB hit on every request) |
| `auth.getUser()` ×50 | one `getSession()` / `requireUser()` helper |
| `auth.users` UUIDs | **imported with the same ids**; email-verified flag kept; Google accounts relinked by email on first login |
| Login popup + `/login` | same UI, new client calls |

**Users won't notice:** they type their email, get a code, and they're in. Nobody needs to reset anything.

---

## 7. Classic retirement: what goes

**Removed** (not ported):
- **Create routes:** `app/dashboard/create/{faceless,gameplay,ugc,3d-character,fake-text}` and their components.
- **API routes:** `app/api/{faceless,avatar,gameplay}`.
- **Library modules (Classic-only):** `lib/{gameplay,avatar,ugc-product,character-story}`, plus the Classic parts of `scene-images`, `scene-videos`, `stock-video` and `video-script`.
- **Infra:** `inngest/` (Inngest fallback) and the Classic branches in `lib/video-workflow/*`.
- **Remotion:** `MainVideo`/`Scene` (after `StudioEpisode` exists).

**Kept and re-homed** onto D1 and the Studio engine:
- AI Film v3 planning and shot code (`lib/ai-film`) and AI Clip (`lib/ai-clip`).
- **Watch out:** AI Film currently imports helpers from `scene-images`, `scene-videos` and `stock-video`. M1 moves the shared pieces into `lib/studio/engine/*` **before** deleting the Classic folders.
- Also kept: captions, music, elevenlabs, references, r2, social, billing, affiliate, analytics, tools.

**Existing users:**
- Old videos stay in the Library (`legacy_videos`) and can be downloaded.
- Credits and subscriptions carry over unchanged.
- Email the active subscribers (including the 2 heavy Faceless users) before cutover.

**SEO pages** for Classic modes (`/faceless-videos`, `/ugc-videos`, `/3d-character-videos`, `/gameplay-videos`, `/videos/*`, related blog and compare pages):
- **Keep the URLs** (they're the Google traffic).
- Point every CTA to Studio.
- Rewrite copy over time to the matching Studio format: faceless → "Narrated story"; UGC → "Story ad"; 3D → the "3D animated" look; gameplay → closest preset or a 301.
- No page may claim a feature that no longer exists. The seo-page-auditor checks this before cutover.

---

## 8. Phases M1–M4

| Phase | Work | Done when |
|---|---|---|
| **M1: Schema + data layer** | D1 databases (dev, prod; the owner creates them), Drizzle schema for the ported + Studio + legacy tables, `wrangler d1 migrations`, `lib/db` repositories, access tests (§5), Classic shared-code extraction (§7), local D1 via Miniflare, `docs/studio/environments.md` | repos + tests pass locally |
| **M2: Auth** | Better Auth (email OTP + Google), email sending, middleware, `requireUser()`, login UI rewired, user import script | dev login works with imported dev users |
| **M3: Credits + billing** | CreditLedger DO, billing services, Dodo webhooks (test mode), top-ups, affiliate, scheduler on D1, rate limits; ledger replay test | dev balances match Supabase 1:1; Dodo test-mode purchase, upgrade, top-up and refund all pass |
| **M4: Data move + cutover** | Export script (the owner runs the SQL/CSV export), transform → D1 import (the owner runs `wrangler d1 execute`), full dry run in dev, cutover runbook | prod switched; Supabase read-only for 30 days, then deleted |

**Cutover runbook (outline):**
1. Announce a ~30 min window.
2. Pause the Dodo webhook retries (Dodo will retry later anyway).
3. Put the app in read-only mode.
4. Do the final export → import.
5. Verify the balances, subscriptions and scheduled posts counts.
6. Switch the auth and DB env.
7. Resume the webhooks.
8. Smoke test: login, purchase (test product), render, scheduled post.

**Rollback:** flip the env back to Supabase (still intact and read-only, so just re-enable writes). Any Dodo events that happened during the window are re-sent by Dodo.

---

## 9. Owner checks before M1

Run these in the Supabase SQL editor (prod) and send the counts back:

```sql
-- 1. Data volume per table
select relname as table, n_live_tup as rows
from pg_stat_user_tables where schemaname = 'public' order by n_live_tup desc;

-- 2. Functions that exist in prod (compare with §3)
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by proname;

-- 3. Users by sign-in method
select coalesce(raw_app_meta_data->>'provider','email') as provider, count(*)
from auth.users group by 1;

-- 4. Are social tokens stored in plain text? (shows only the column names and the length of the first token)
select column_name from information_schema.columns
where table_schema='public' and table_name='social_accounts';
```

---

### 9.1 Prod results (owner ran the checks, 2026-12-03)

**Row counts** (total under 3,000 rows, so the import is trivial):

| Table | Rows | | Table | Rows |
|---|---|---|---|---|
| profiles | 567 | | scheduled_post_targets | 56 |
| video_generation_jobs | 527 | | scheduled_posts | 41 |
| credit_accounts | 461 | | billing_subscriptions | 16 |
| credit_transactions | 171 | | credit_periods | 11 |
| billing_webhook_events | 104 | | billing_paid_terms | 11 |
| video_generations | 103 | | social_accounts | 10 |
| billing_checkout_attempts | 76 | | referral_attributions | 1 |
| billing_customers | 76 | | product_references | 1 |
| tool_rate_limits | 63 | | the other 4 | 0 |

**What that means:**
- **106 profiles have no credit account** (567 vs 461). The import creates zero-balance accounts for them, so every user ends up with one.
- **Functions:** prod has the 29 from §3 **plus 2 that aren't in the repo migrations**:
  - `rls_auto_enable`: a Supabase helper, dropped.
  - `set_video_job_updated_at`: an `updated_at` trigger, moves to the repository layer.

  Nothing else is missing.
- **Sign-in methods:** Google 319, email code 248. Both have a direct Better Auth equivalent, and there are no passwords.
- **Social tokens are already encrypted** (`access_token_encrypted`, `refresh_token_encrypted`): AES-256-GCM in `lib/social/encryption.ts` with `SOCIAL_TOKEN_ENCRYPTION_KEY`.
  - The ciphertext is copied as-is.
  - The **same key** is set as a Worker secret (by the owner).
  - Decryption keeps working through `nodejs_compat` crypto.
  - No user has to reconnect their socials.

## 10. Decisions (2026-12-03)
1. Login emails go through **Cloudflare Email Service**.
2. **Dev first, then prod:**
   - M1–M4 are built and fully rehearsed against the dev Supabase → dev D1 (import, balances matched 1:1, login, Dodo test mode).
   - The prod migration is its own step afterwards, with the cutover runbook in §8.
3. M1–M4 finish before any Studio feature code. R0 design runs in parallel.

**Still to schedule:** the prod cutover window. The suggestion is a weekday at 3am ET (1:30pm IST).

## 11. M1 status (2026-12-03): built in dev, prod untouched

- **Schema:** `lib/db/schema/` (auth, billing, social, studio, legacy), 34 tables. Migration `db/migrations/0000_studio_init.sql`.
- **Access layer:** `lib/db`, with owner-scoped `userDb()` and reason-tagged `systemDb()`. An ESLint guard keeps raw clients out of `app/`, `components/` and `lib/studio/`.
- **Tests:** `npm run test:studio-db` runs 13 checks in an in-memory D1, all passing.
- **Config:** `wrangler.studio-dev.jsonc` holds the dev D1 `creatvid-dev`. Never deployed.
- **Environments and variables:** see `docs/studio/environments.md`.
- **Moved to the Classic-retirement change:** extracting `lib/ai-film`'s shared helpers. This keeps M1 free of live-code edits.
- **Next:** apply the migration to the remote dev D1 (the owner runs `npm run studio:db:migrate:dev`), then M2 auth.

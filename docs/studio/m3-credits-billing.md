# M3: credits and billing on D1

Status: **M3a (ledger), M3b (billing), M3c (scheduler, rate limits, cron, affiliate) and M3d (import + 1:1 check) are built on `revamp-v1`.** They are active only when
`NEXT_PUBLIC_AUTH_BACKEND=studio`. Prod (flag unset) runs the same Supabase queries as
before; the queries were moved into `lib/billing/store/supabase.ts`, but none of them changed.

## How it fits together

| Piece | File | Notes |
|---|---|---|
| Credit ledger | `lib/credits/ledger.ts` | Ports `refresh_credit_account`, reserve/settle/refund, paid terms, top-up grant, payment reversal, `get_billing_access`. Each user operation is one atomic D1 batch, claimed with `credit_accounts.op_token` and retried on conflict. This replaces the planned per-user Durable Object. |
| Billing functions | `lib/billing/d1/functions.ts` | Ports `begin_billing_checkout`, `sync_billing_subscription`, `record_subscription_payment_state`, `begin_topup_checkout`, `get_topup_state`, `begin_subscription_upgrade`, `apply_paid_subscription_upgrade` + `apply_native_subscription_upgrade` |
| Billing store | `lib/billing/store/` | `BillingStore` interface. `supabase.ts` (prod today) and `d1.ts` (Studio). `billingStore()` picks one from the same flag as login. |
| Dodo orchestration | `lib/billing/dodo/*` | Shared by both backends. It no longer touches a DB client directly. |
| Signed-in user | `lib/billing/session.ts` | `getBillingUser()` returns the Supabase user (default) or the Better Auth user (Studio). Used by every `/api/billing/*` route. |
| Credits badge | `app/api/billing/credits` | Under Studio, reads the D1 ledger. |
| Auto-post scheduling | `lib/social/schedule-d1.ts` | Ports `create_scheduled_post_with_targets` and `recompute_scheduled_post_status`. A post points at a Classic `legacy_videos` row or a Studio episode with a finished render. |
| Rate limits | `lib/tools/rate-limit-d1.ts`, `lib/tools/rate-limit.ts` | Ports `consume_tool_rate_limits` to the `tool_rate_limits` table. A request counts against every bucket or none, in one atomic batch. Not the Workers Rate Limiting binding: that binding only has 10 s / 60 s windows and counts per location, and these limits need daily windows and a global daily cap. `consumeRateLimitBuckets()` picks Supabase or D1 by the flag. |
| Credit cron | `workers/studio-cron.ts`, `wrangler.studio-cron.jsonc` | A separate **dev** Worker. Every 15 min it calls `refreshDueAccounts` on the dev D1. The prod `credit-scheduler` is untouched. |
| Affiliate | `lib/affiliate/attributions.ts` | `referral_attributions` on Supabase or D1, by the flag. A Studio signup records the Affonso cookie through Better Auth's user-created hook (`lib/auth/server.ts`), the same as the Supabase auth callback. |

Migration `0003_social_parity` adds what M1 missed from Supabase:
- the `partially_published` post status
- one target per platform
- one row per connected provider account
- the scheduler's dispatch indexes

It rebuilds `scheduled_posts` and keeps the targets aside while doing so, because D1 always enforces foreign keys and a plain rebuild would cascade-delete them.

Not yet wired to D1: the Classic schedule page (`app/dashboard/schedule-post`) and the social-scheduler Worker. Both still read `video_generations` on Supabase. They move at cutover (M4), together with the Studio schedule UI.

Tests: `npm run test:studio-db` covers access, auth, credits, billing and social/limits/cron, all on an in-memory D1.
Prod-path check: `node tests/billing/provider-flow.test.mjs` gives 10/11, the same as before M3.
The one failure is older than M3: it comes from the test's payment-date fixture.

## Owner: Dodo test-mode run on dev (when ready)

`next dev` with the Studio flag uses the **remote** dev D1 (`creatvid-dev`, `"remote": true` in
`wrangler.studio-dev.jsonc`), so localhost sees the imported data. Tests and `verify-import.mjs`
use `wrangler.studio-test.jsonc`, an in-memory local D1 whose id is a placeholder, so they can never
touch a real database. In Studio mode, `/dashboard` redirects to `/studio`, and `/studio` shows
the temporary account and billing panel.

1. In `.env.local`, set Dodo to **test mode** (`DODO_PAYMENTS_ENVIRONMENT=test_mode`, test API
   key, test webhook key, test product ids). Keep `NEXT_PUBLIC_AUTH_BACKEND=studio`.
2. Apply the D1 migrations to dev: `! npm run studio:db:migrate:dev`.
3. Expose the dev server for webhooks, e.g. `! npx cloudflared tunnel --url http://localhost:3000`.
   Add `<tunnel>/api/billing/webhook` as a webhook in the Dodo **test** dashboard, and use that
   webhook's signing key.
4. Apply the new migrations (0002, 0003) the same way as step 2. When you want the cron:
   `! npx wrangler deploy -c wrangler.studio-cron.jsonc` (dev D1 only).
5. Sign in on Studio, then in the billing page run these, using Dodo's test card:
   subscribe → top-up → upgrade → refund one payment from the Dodo dashboard.
6. Check D1 after each step:
   `! npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --command "select balance, subscription_balance, plan_id from credit_accounts"`

## M3d: copy dev Supabase into dev D1, and prove it matches 1:1

The scripts are in `scripts/studio/`. Only step 1 talks to Supabase, and only by reading.

| Step | Who | Command |
|---|---|---|
| 0. D1 schema up to date (0002, 0003) | owner | `! npm run studio:db:migrate:dev` |
| 1. Export dev Supabase (read-only) | owner | `! node --env-file=.env.local scripts/studio/export-supabase.mjs --ref <dev-project-ref>` |
| 2. Build `import.sql` | owner or Claude | `node scripts/studio/import-data.mjs tmp/studio-export/<folder>` |
| 3. 1:1 check (in-memory D1) | owner or Claude | `node scripts/studio/verify-import.mjs tmp/studio-export/<folder>` |
| 4. Load into dev D1 | owner | `! npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --file tmp/studio-export/<folder>/import.sql` |
| 5. Confirm the totals | owner | `! npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --command "select (select count(*) from \"user\") users, (select count(*) from credit_accounts) accounts, (select coalesce(sum(balance),0) from credit_accounts) balance, (select count(*) from credit_transactions) transactions, (select count(*) from billing_subscriptions) subscriptions, (select count(*) from scheduled_posts) posts, (select count(*) from legacy_videos) legacy_videos"` |

- **Ref guard:** `--ref` is the subdomain of the Supabase URL in `.env.local`. The export refuses to run when the two don't match.
- **Export contents:** it writes `tmp/studio-export/<ref>-<time>/`, which is git-ignored. The folder holds emails and encrypted social tokens, so delete it when you're done.
- **`import.sql` clears dev D1:** it first removes all users, sessions and imported tables, so D1 becomes an exact copy of the export. Everyone signs in again afterwards: the email code works straight away, and Google links to the account by email.
- **What the check compares**, per credit account at the export time:
  - balance, plan balance, plan and current period
  - that the ledger adds up to the balance
  - billing access and top-up state, against Supabase's own `get_billing_access` / `get_topup_state`
  - a replay: a refresh at that moment must change nothing

  An account whose month had already ended is reported as *due*, not as a failure, because Supabase refreshes it on the next read too. The check also compares row counts and post statuses. Step 3 prints the totals that step 5 must show.
- **Not copied:** Supabase columns with no D1 column are listed in step 2's report. `video_generations` become `legacy_videos` (finished videos plus any video a post points at).
- **Prod (M4):** the same scripts, run against the prod export, only during cutover.

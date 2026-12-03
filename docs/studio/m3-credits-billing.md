# M3: credits and billing on D1

Status: **M3a (ledger), M3b (billing) and M3c (scheduler, rate limits, cron, affiliate) are built on `revamp-v1`.** They are active only when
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

## Still to do in M3

- **M3d:** an import script (credits, billing, social) from a Supabase export, plus a replay
  check that the D1 balances equal Supabase 1:1.

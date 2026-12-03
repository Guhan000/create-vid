# M3: credits and billing on D1

Status: **M3a (ledger) and M3b (billing) are built on `revamp-v1`.** They are active only when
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

Tests: `npm run test:studio-db` (access, auth, credits, billing on an in-memory D1).
Prod-path check: `node tests/billing/provider-flow.test.mjs` gives 10/11, the same as before M3.
The one failure is older than M3: it comes from the test's payment-date fixture.

## Owner: Dodo test-mode run on dev (when ready)

1. In `.env.local`, set Dodo to **test mode** (`DODO_PAYMENTS_ENVIRONMENT=test_mode`, test API
   key, test webhook key, test product ids). Keep `NEXT_PUBLIC_AUTH_BACKEND=studio`.
2. Apply the D1 migrations to dev: `! npm run studio:db:migrate:dev`.
3. Expose the dev server for webhooks, e.g. `! npx cloudflared tunnel --url http://localhost:3000`.
   Add `<tunnel>/api/billing/webhook` as a webhook in the Dodo **test** dashboard, and use that
   webhook's signing key.
4. Sign in on Studio, then in the billing page run these, using Dodo's test card:
   subscribe → top-up → upgrade → refund one payment from the Dodo dashboard.
5. Check D1 after each step:
   `! npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --command "select balance, subscription_balance, plan_id from credit_accounts"`

## Still to do in M3

- **M3c:** scheduled posts on D1 (`create_scheduled_post_with_targets`,
  `recompute_scheduled_post_status`), tool rate limits (Workers Rate Limiting binding), the
  credit-scheduler cron calling `refreshDueAccounts`, and affiliate `referral_attributions` on D1.
  Today `referralForCheckout` still reads Supabase. A failure there is caught and never blocks
  checkout.
- **M3d:** an import script (credits, billing, social) from a Supabase export, plus a replay
  check that the D1 balances equal Supabase 1:1.

# Dodo setup and rollout

The app now has real hosted-checkout and customer-portal entry points. They require your Dodo configuration; enabling the UI does not fabricate a purchase. No remote schema changes, Dodo products, purchases, or videos were created during implementation.

## Your next steps

1. In your Dodo dashboard, use **test mode** first. Create these recurring USD subscription products (ten in total):

| Plan | Monthly product: every 1 month | Annual product: every 1 year | Credits each month, either product |
| --- | ---: | ---: | ---: |
| Starter | $29 | $288 ($24/month equivalent) | 2,900 |
| Creator | $49 | $504 ($42/month equivalent) | 4,900 |
| Pro | $89 | $984 ($82/month equivalent) | 8,900 |
| Ultra Pro | $199 | $2,304 ($192/month equivalent) | 19,900 |
| Ultra Meter 1 | $299 | $3,384 ($282/month equivalent) | 29,900 |
| Standard (legacy) | $39 | $384 ($32/month equivalent) | 3,900 |

**Standard is a legacy plan** (replaced by Starter and Creator on 2026-10-21). It is never shown or sold, and the subscribe/upgrade routes reject it, but existing subscribers keep renewing on its products. Every renewal is validated against the configured price, so **never edit, reprice or archive the Standard products** while anyone is subscribed to them, and keep `DODO_PRODUCT_STANDARD_*` set. A new environment that has never sold Standard does not need those two products.

Use fixed prices, quantity one, tax-exclusive USD, no trial, no discounts, no add-ons, and no purchasing-power-parity adjustment. Set the payment frequency to the interval above. Keep the product's overall subscription duration long enough to renew; payment frequency and total subscription duration are different fields. Do not configure Dodo credit entitlements: this application owns the credit ledger. Keep customer-portal **Allow Subscription Updates OFF**: it permits both upgrades and downgrades. The app owns upgrade-only changes. Under Settings → Subscriptions, enable **Collect Plan Change Payments by Payment Link**. Keep **Cancel at Next Billing Date ON**; turn immediate cancellation and pause off unless you explicitly want those portal actions. [Dodo plan changes](https://docs.dodopayments.com/developer-resources/subscription-upgrade-downgrade), [portal settings](https://docs.dodopayments.com/features/customer-portal).

2. Generate a server API key under Developer → API Keys. Add an endpoint under Developer → Webhooks:

   `https://YOUR_DOMAIN/api/billing/webhook`

   Enable `payment.succeeded`, `payment.failed`, `payment.cancelled`, and all available subscription lifecycle events (including `subscription.active`, `subscription.renewed`, `subscription.plan_changed`, `subscription.updated`, `subscription.cancelled`, `subscription.failed`, `subscription.on_hold`, `subscription.expired`, and any available past-due/paused events), `refund.succeeded`, `dispute.lost`, and `dispute.accepted`. Store the signing secret as `DODO_PAYMENTS_WEBHOOK_KEY`. The route verifies the raw request signature and needs no browser session. See [Dodo subscriptions](https://docs.dodopayments.com/developer-resources/subscription-integration-guide) and [webhooks](https://docs.dodopayments.com/developer-resources/webhooks).

3. Fill the variables in [dodo.env.example](dodo.env.example) in your hosting environment. `APP_URL` must be the exact public HTTPS origin; localhost HTTP is allowed only in test mode. Product IDs, API key, webhook endpoint and secret must all belong to the same Dodo environment. Never put secrets in `NEXT_PUBLIC_*`, chat, or committed files.

4. Back up the database and run the read-only preflight in [billing-preflight.sql](billing-preflight.sql). Resolve duplicates, inconsistent balances and unresolved legacy jobs before rollout. Apply unapplied migrations in timestamp order in staging. If the earlier credit/Dodo migrations and permission patch are already applied, run **only `20260927160000_align_dodo_upgrade_cycles.sql`** (after `20260927150000_add_subscription_upgrades_and_access.sql`, if that earlier migration is still unapplied) for this upgrade/access release. Deploy the matching app and Cloudflare credit scheduler together, pausing new generation submissions during the privilege change. These scripts are for unapplied migrations; do not rerun them over an already-applied schema.

5. In test mode, verify checkout, a confirmed first payment, duplicate/replayed webhooks, failed renewal, cancellation, a full refund and an annual subscription. Confirm the annual customer receives only one month's allocation now and has twelve scheduled credit periods. A checkout redirect or `subscription.active` alone must not create credits. Dodo documents an initial charge delay of roughly 2–10 minutes after activation; the UI shows confirmation pending.

6. After staging passes, finish Dodo merchant onboarding/activation, create the equivalent live products, configure the live webhook and live secrets, set `DODO_PAYMENTS_ENVIRONMENT=live_mode`, and deploy. Configure available recurring payment methods in Dodo; the hosted checkout handles their collection. No card details pass through this app.

## Credit top-ups (one-time product)

Subscribers can buy one-time credit top-ups ($50 = 4,000 credits, $50–$500 per purchase, $2,000 per day). Create one more product, **one-time**, $50 USD, tax-exclusive, no pay-what-you-want, no PPP, no discount, no credit entitlements, and set `DODO_PRODUCT_TOPUP`. It uses the same webhook endpoint and events (`payment.succeeded`, `refund.succeeded`, `dispute.lost`, `dispute.accepted`). Full setup, deploy order, support SQL and rollback: [billing-topups.md](billing-topups.md).

## Monthly credits for yearly subscriptions

A verified annual payment creates a paid term with twelve monthly credit periods. Only the current period is granted. Credits refresh on the UTC subscription anniversary (with month-end clamping), not the first of every calendar month. Unused subscription credits expire; existing legacy credits remain non-expiring.

`workers/credit-scheduler.ts` runs from a Cloudflare Cron Trigger every 15 minutes (`wrangler.credit-scheduler.jsonc`). It directly calls the existing Supabase `refresh_due_credit_accounts` RPC in batches of 500, up to 20 batches per invocation. No Inngest service or keys are needed for credits. No video workflow/queue changes are required.

You do **not** need an additional Supabase cron, Dodo monthly invoice, or manual monthly grant for annual subscribers. Balance reads and generation reservations also refresh due periods atomically, so a delayed scheduler cannot give extra credits or block a due refill. No monthly refill calls a media provider. Failed scheduled runs surface in Cloudflare logs; the next scheduled run resumes from the persisted DB state. No immediate retry is promised. Overlapping invocations and uncertain HTTP responses are safe because SQL locks, period IDs and grant markers prevent duplicate allocations. A capped run logs `credit_refresh_batch_cap`; monitor repeated caps/backlog as usage grows.

### Deploy the credit scheduler

Apply the billing migrations first. Configure the dedicated Worker's secrets using Wrangler's interactive prompts (do not put values in source):

```sh
npx wrangler secret put SUPABASE_URL --config wrangler.credit-scheduler.jsonc
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config wrangler.credit-scheduler.jsonc
npm run credits-scheduler:deploy
```

Use the Supabase project URL and service-role key for the same database as the production app. This Worker calls Supabase's HTTPS RPC API, not a direct PostgreSQL connection. It has no public HTTP handler; `workers_dev` and preview URLs are disabled. Dodo and video-provider credentials are unnecessary here.

For the production environment, keep the following ignored local file:

```dotenv
# .env.credits-workflow.prod
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_PRODUCTION_SERVICE_ROLE_KEY
```

Upload that file to Cloudflare as encrypted Worker secrets, then deploy and tail the explicitly named production environment:

```sh
npm run credits-scheduler:secrets:prod
npm run credits-scheduler:deploy
npm run credits-scheduler:tail
```

The secrets command validates that both values are present and rejects unrelated keys before contacting Cloudflare.

The env file is only an input to `wrangler secret bulk`; `wrangler deploy` does not publish it as plaintext. The file remains ignored by Git. Keep only these two keys in it. Do not add Dodo, R2, AWS, video, browser, or public Supabase keys to this Worker.

For staging, append `--env staging` to both secret commands and deploy with `npx wrangler deploy --config wrangler.credit-scheduler.jsonc --env staging`. Use a separate staging database and test-mode Dodo products. Cron Trigger changes can take time to propagate; verify the deployed Trigger and invocation logs in the Cloudflare dashboard. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

For local testing, `npm run credits-scheduler:dev` enables scheduled-event testing. Trigger `/__scheduled` only with local/test database credentials configured. `npm run test:billing` tests scheduler behavior using mocked HTTP and an in-memory SQL database, with no remote writes.

The previous, unshipped Inngest credit function and its registration have been removed. If it was independently deployed before this change, disable that old credit schedule in Inngest when deploying Cloudflare. The retained legacy video-related Inngest files are outside this change; production credit scheduling has no dependency on them.

Cancellation stops future provider renewals; already-paid months remain available until the paid term ends. A full refund or lost/accepted dispute revokes the term's unspent subscription credits and future allocations. A failed annual renewal creates no next-year schedule.

## SQL audit findings

- None of these billing migrations drops/truncates tables, deletes existing history, resets balances, or clears legacy plan metadata. Legacy plan labels are ignored as paid entitlements unless backed by a verified credit period.
- The lifecycle migration does backfill debit `charge_state`, add constraints/indexes, install a status trigger, and revoke browser generation writes and financial profile writes. These are intentional behavior changes, not a no-op migration. Existing server actions have been updated to use the privileged client and bind ownership to authenticated users.
- Own-profile reads remain supported. Profile creation and identity synchronization run from the Auth trigger and verified server callback; direct browser inserts and updates are revoked. Financial functions are service-role-only with an empty search path. Generation JSON identifiers are quoted and values parameterized; ownership, status and charge fields are overwritten by the server-side function.
- Customer/user mappings are constrained as one compound foreign key. Payment grants/reversals use the same transaction advisory lock; account balance changes serialize on the account row. Duplicate webhook deliveries cannot double-grant; a reversal delivered before payment leaves a tombstone that blocks a late grant.
- The unique generation-debit index intentionally fails on duplicates instead of deleting financial records. ALTER TABLE and index creation can hold locks; apply during a maintenance window with the matching app release. Test on a staging copy, not only an empty database. Take a backup first.
- Local PGlite tests cover SQL semantics, ownership/permissions, refunds, anniversary boundaries and idempotence. They do not prove multi-connection PostgreSQL contention behavior or inspect production data/schema drift. The remote database was not queried or migrated in this change.

## Current limits and operating procedure

- Checkout/portal are enabled in the app, but cannot contact Dodo until credentials and products are configured. Missing configuration returns an actionable error instead of granting credits.
- Checkout POST requires a verified session and the configured Origin. It binds customers server-side and reuses an idempotent checkout attempt for 25 hours, exceeding the [24-hour hosted session lifetime](https://docs.dodopayments.com/developer-resources/checkout-session). A different-plan checkout is blocked while that attempt remains open. Retry the same plan to resume it.
- Immediate upgrades to any higher tier are supported within the current monthly/yearly cadence. Downgrades and cadence switches are rejected. Coupons, trials, add-ons, top-ups and partial-refund credit adjustments remain unsupported. Manage billing opens the provider portal for invoices, payment details and cancellation. Existing paid terms block a second subscription. Do not manually change provider products or enable portal subscription updates; those bypass the app's upgrade policy.
- Partial monetary refunds do not automatically remove credits. Handle those deliberately with support; only verified full refunds revoke the entire term. Consumed credits cannot be recovered as cash by this ledger.
- Dodo payment objects do not expose an immutable service-period snapshot. The adapter retrieves current subscription/payment data and rejects stale or ambiguous charges that cannot be matched safely. Monitor failed webhook deliveries and replay after transient errors; older-cycle failures require reviewing the provider payment and applying the exact verified historical term through a trusted operational process. No automatic historical reconciliation worker is implemented.
- The webhook handler uses short provider timeouts and returns non-2xx on processing failure so Dodo can retry. Event IDs are marked processed only after handling succeeds. Period/payment idempotence is independently enforced in SQL. Ensure monitoring covers exhausted retries.
- Test/live records have separate provider namespaces, but share the application's user credit account. Use a separate staging Supabase database for test mode. Do not accumulate test purchases in the production ledger and then switch that database to live mode.

See [billing.md](billing.md) for the cost model. Dodo's current published fees include 4% + $0.40 base cards, +0.5% subscription billing, and +1.5% international cards; some methods and recovery/refund/dispute/payout operations have extra fees. The model now uses 4.5% + $0.40 baseline and 6% + $0.50 stress, not a guaranteed merchant quote. Fee-on-tax, payment-method mix, refunds and fixed overhead still need actual invoice reconciliation. [Dodo pricing](https://dodopayments.com/id/pricing).


## If SQL Editor reports `subscription_balance already exists`

The original hardening script is a one-time migration, not an edit/save operation. Running it again attempts to recreate its columns, tables, indexes and functions. The column error confirms that column exists; it does not alone prove the entire migration finished.

If you already ran the original hardening migration successfully, do not rerun it. Run the entire `supabase/migrations/20260927140000_patch_credit_permissions.sql` in a new SQL Editor query instead. This transactional, repeatable follow-up checks required hardening objects and applies the reviewed permission changes without altering balances, ledger rows, paid terms or monthly schedules. If its prerequisite check fails, stop and inspect the partial installation rather than dropping objects or changing every statement to `IF NOT EXISTS`.

The other review change removed a blanket reset of legacy plan labels from the original script. If the older script already cleared those labels, this patch cannot reconstruct them; balances were not reset. Restore historical labels only from verified records/backups if needed. The Cloudflare scheduler switch requires no additional credit-schema change.

Apply the Dodo migration separately only if it has not already been applied. For a new database, apply all migrations in timestamp order, including the follow-up permission patch. Do not edit migration-history bookkeeping simply to suppress an SQL Editor error.

## Upgrade and payment-recovery acceptance checks

An upgrade charges the full tier price difference immediately, plus applicable tax, even late in a billing period. For example, Starter → Pro costs $60 for monthly billing or $696 for annual billing, and legacy Standard → Creator costs $10 or $120. After verified payment Starter → Pro adds 6,000 credits to the current monthly period and sets remaining monthly allocations to 8,900. Existing usage stays deducted. Dodo starts a new billing cycle at the upgrade: monthly/yearly cadence stays the same, but the renewal date changes. The current credit period is extended to the first new monthly anniversary; annual subscribers then have eleven future monthly refills, ending at the new annual renewal. Previously consumed credits are not granted again.

The application uses Dodo's native `difference_immediately` mode with `effective_at: immediately` and `on_payment_failure: prevent_change`. It no longer PATCHes the renewal date back. The verified webhook atomically records the provider cycle, updates the funded term, adds the credit difference, and aligns future monthly allocations. Opening billing also reconciles a successful pending payment without another charge, so delayed webhooks can recover. Failed/cancelled optional upgrades close without granting credits. See [change-plan behavior](https://docs.dodopayments.com/developer-resources/subscription-upgrade-downgrade).

Test each of the six higher-tier combinations in both cadences, a repeated click, a declined upgrade, and payment success followed by delayed/replayed webhooks. Confirm the new renewal date matches Dodo, the current allowance increases only by the tier difference, and subsequent monthly credit dates follow the new cycle. The highest tier has Manage billing and no upgrade. A pending upgrade prevents another simultaneous plan change; an ambiguous expired request needs support reconciliation, not a fresh charge.

For a failed recurring payment, new generation and retries are blocked server-side, including attempts to spend legacy credits. Billing remains accessible for payment recovery; history remains readable and already-running jobs keep their existing workflow. Past-due/on-hold/paused/failed states also block access. `subscription.active` alone cannot clear an unpaid-payment marker: a verified successful payment must be recorded. Check recovery through the portal, the resulting payment webhook, and restored generation access. An optional upgrade failure does not mark the original paid plan unpaid. Already-funded annual credit dates continue on schedule while spending is blocked.

Full refunds or lost/accepted disputes on an applied upgrade revoke that funded term's remaining credits and future periods; support must reconcile the subscription before further use. There is no automatic cash refund, fallback to the old tier, or provider cancellation. Configure webhook failure monitoring and review exhausted retries.

## Exact merchant settings for this implementation

- **API key:** server-side key with write permission for customer creation, checkout and subscription changes. Use test-mode credentials and products together; production needs its own matching live configuration.
- **Settings → Subscriptions → Collect Plan Change Payments by Payment Link: ON.** Required by `collect_via_payment_link: true`. If absent from your dashboard, ask Dodo to enable that capability; a missing capability rejects the upgrade request.
- **Customer Portal → Allow Subscription Updates: OFF.** The app enforces higher-tier-only upgrades. Dodo's portal setting enables both directions and can bypass that policy.
- **Cancel at Next Billing Date: ON.** Keep immediate cancellation and customer pause off for this paid-through-term flow. Leave invoice/payment-method management available.
- **Webhook endpoint:** `https://YOUR_DOMAIN/api/billing/webhook`. Locally, use your currently running public tunnel URL plus that path. A stopped/changed tunnel prevents delivery. Local and production endpoints each have their own **signing secret**, not webhook ID, in `DODO_PAYMENTS_WEBHOOK_KEY`.
- **Events:** `payment.succeeded`, `payment.failed`, `payment.cancelled`; `subscription.active`, `subscription.renewed`, `subscription.plan_changed`, `subscription.updated`, `subscription.on_hold`, `subscription.failed`, `subscription.cancelled`, `subscription.expired`; `refund.succeeded`, `dispute.lost`, `dispute.accepted`. Enable additional subscription lifecycle events if offered. Check delivery logs for 2xx; replay failed successful-payment events after deploying the patch.
- The original eight subscription products can be reused (Standard as legacy); only the four Starter/Creator products are new. No Dodo-managed credit balances or extra annual invoices are needed.

After applying migration 160000 and deploying the matching code, refresh `/dashboard/billing`. An already-successful pending upgrade is recovered from Dodo. Never buy the upgrade a second time to repair credits. A synchronization error stays visible and offers **Refresh billing status**; inspect server logs for missing migrations or provider errors. This recovery does not fabricate historical payments or clear reversal tombstones.

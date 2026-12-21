# Phase 3: D1 services (done 2026-12-20)

The Postgres functions the app calls now have D1 versions in TypeScript (`lib/db/d1/`). Tests show
they behave the same, including under races. Nothing is wired in: the app still runs on Supabase,
no D1 database exists yet, and nothing changed for users.

## What was ported

| Postgres | D1 (`lib/db/d1/`) |
|---|---|
| `refresh_credit_account` | `Ledger.refresh()` (ledger.ts), `refreshCreditAccount` |
| `refresh_due_credit_accounts` | `refreshDueCreditAccounts` (each account in its own operation; honours `signal`) |
| `reserve_generation_credits` | `reserveGenerationCredits` |
| `create_generation_with_credits` | `createGenerationWithCredits` (credit hold and video row in one batch) |
| `refund_generation_credits` | `refundGenerationCredits` |
| trigger `video_generation_finalize_credits` + `clear_video_generation_queue_state` | `updateVideoGenerationsWithCredits` (and the SQLite triggers from Phase 2 as a safety net) |
| `apply_provider_paid_term`, `record_paid_credit_term`, `revoke_paid_credit_term` | `applyProviderPaidTerm` (+ internal helpers) |
| `reverse_provider_payment` | `reverseProviderPayment` |
| `sync_billing_subscription` | `syncBillingSubscription` |
| `record_subscription_payment_state` | `recordSubscriptionPaymentState` |
| `get_billing_access` | `getBillingAccess` |
| `get_topup_state`, `begin_topup_checkout`, `grant_topup_credits` | `getTopupState`, `beginTopupCheckout`, `grantTopupCredits` |
| `begin_billing_checkout` | `beginBillingCheckout` |
| `begin_subscription_upgrade`, `apply_paid_subscription_upgrade`, `apply_native_subscription_upgrade` | `beginSubscriptionUpgrade`, `applyNativeSubscriptionUpgrade` |
| `billing_plan_credits`, `billing_plan_price_cents` | `planCredits`, `planPriceCents` |
| `create_scheduled_post_with_targets` | `createScheduledPostWithTargets(db, userId, args)` |
| `recompute_scheduled_post_status` | `recomputeScheduledPostStatus(db, userId, args)` (one UPDATE) |
| `consume_tool_rate_limits` | `consumeToolRateLimits` (one atomic batch) |

That covers all 18 functions the app calls, plus the 6 helpers they call and the trigger work.
`handle_new_user` (profile on signup) goes to Phase 4. `grant_new_user_welcome_credits` is no
longer used: its trigger was dropped on `main`.

## How it replaces transactions and locks

D1 has no interactive transactions. A batch of statements does commit atomically, all or nothing.
Every operation (`runWork` in `runtime.ts`) runs in three steps:

1. **Read and lock.** It reads what it needs, after taking "locks". A lock is the current version of
   a key in the new `d1_locks` table (`db/migrations/0002_d1_support.sql`). The keys are the ones
   Postgres locked:
   - `credit:<user>`: Postgres's `for update` on the credit account, taken by every refresh.
   - `pay:<provider>:<payment>`: the payment advisory locks.
   - `topups:<user>`: the top-up lock and the top-up row locks.
2. **Compute and queue.** The user's credit state (account, periods, paid terms) is loaded once into
   a `Ledger` and changed in memory. The same changes are queued as SQL, in the order the Postgres
   function ran them, so foreign-key and unique-key behaviour is identical.
3. **Commit one batch.** The batch first bumps every lock version it read, then runs the writes.
   - If another operation committed under one of those keys meanwhile, the bump matches no row.
     A guard statement (`d1_guard`) then aborts the whole batch, and the operation re-runs with
     fresh reads, up to 10 times with a small random delay.
   - A unique-key clash (for example two inserts of the same debit) is retried the same way.
     On the retry the operation sees the other one's row and returns the idempotent answer.
   - An operation that throws (a Postgres `raise exception`) commits nothing. The error message is
     the same text as in Postgres.

Rate limits don't use this, because many requests can share one bucket. They are one batch:
create the window rows, add 1 to all of them only if none is full, then read the counts.

## Tests (`npm run test:cf-migration`, about 90 s, offline)

The suite runs the Phase 2 schema tests, the generator check and two new files. Both new files use
a local D1 (workerd through wrangler's `getPlatformProxy` and the test-only
`tests/cf-migration/wrangler.test.jsonc`). Nothing remote is used.

**`d1-parity.test.mjs`: 15 scenarios.**
- Each scenario runs on Postgres (the real SQL functions from `supabase/migrations`, in PGlite).
  Then the same scenario runs on D1.
- Every step's return value or error message must match, and so must all 21 tables afterwards.
  Generated ids are compared as stable labels, and times as minutes from the scenario start.
- Scenarios:
  - new account
  - monthly grant and idempotent reservations
  - create generation: double submit, reused id, unknown column
  - status changes: settle, refund, immutable, refunded
  - queue state cleared
  - period expiry and the due-account sweep
  - refund after the period rolled over
  - payment reversal
  - paid terms: yearly, duplicate, overlap, invalid input
  - subscription sync, payment failure and recovery, access
  - top-ups: reuse, cap, grant, duplicate grant, reversed before grant, clawback
  - subscription checkout
  - monthly upgrade
  - legacy yearly upgrade with shifted and added periods
  - scheduled posts: 9 validation errors and status roll-up
  - rate limits
- **Sensitivity check:** three small bugs were planted in the D1 code (top-up cap, expiry amount,
  refund after rollover), and each made at least one scenario fail.

**`d1-concurrency.test.mjs`: 11 races on D1.**
- double-submitted video
- the last credits: 5 videos, credits for 2
- 10 parallel videos
- failure reported 4 times
- complete racing fail
- duplicate paid-term webhook
- duplicate top-up webhook
- chargeback racing its grant
- parallel top-up checkouts
- 10 requests against a rate limit of 3
- recompute limited to the owner

**Lock check:** with the lock bumps switched off, 4 of the 11 races fail. Credits were
double-spent, debits overwrote each other, a chargeback left credits behind, and two checkouts
stayed open. The other 7 races are also protected by unique keys and conditional updates.

Also checked: `tsc` clean, ESLint clean, `next build` passes.

## Differences callers will see

- **Timestamps** come back as `2026-12-20T10:00:00.000Z`. Supabase returns
  `2026-12-20T10:00:00.123456+00:00`. Same instant; any caller that compares them as text must
  parse them first.
- **Errors**: the D1 functions throw `DbFunctionError(message)`. The Supabase wrappers return
  `{ data, error: { message } }`. The wiring layer converts, so callers keep their error handling.
- **Scheduling** takes the user id explicitly. Postgres read it from `auth.uid()`.
  `recomputeScheduledPostStatus` limits the update to that user's posts when given one, which is
  what row-level security did.
- **`get_billing_access`** reads under the user's credit lock. That costs nothing when nothing is
  written.
- **Rate limits**: a request that lists the same bucket twice counts it once. Postgres counted it
  twice. No caller does this.

## Phase 3b (done): the rest of `lib/db`

Done in `docs/cf-migration/phase3b-d1-client.md`: a supabase-js client answered by D1 runs every
`lib/db` function, and `rpc()` reaches the ports above. What follows is the gap as it stood
before that.

The other ~93 `lib/db` functions are plain table reads and writes (videos, social accounts,
schedule, product references, jobs, affiliate, profiles). They still need D1 versions. `lib/db`
also needs a backend switch (`DB_BACKEND=supabase|d1`) that sends each call to one side or the
other and keeps the `{ data, error }` results. Their D1 writes to `billing_topups`,
`billing_plan_changes` and `billing_checkout_attempts` must write only the changed columns, so they
can't undo a locked operation's update.

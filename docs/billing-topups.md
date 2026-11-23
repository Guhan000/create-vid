# Credit top-ups (one-time, subscribers only)

One-time credit purchases on top of a plan, sold through a Dodo one-time product.

| Rule | Value |
|---|---|
| Price | $50 = 4,000 credits ($0.0125 per credit; plans are $0.01) |
| Per purchase | $50 to $500 in $50 steps (Dodo quantity 1–10, set by our server; the customer can't change it) |
| Daily cap | $2,000 per user in any rolling 24 hours (open checkouts count until they expire after 2 hours) |
| Who can buy | Active subscription with a current paid term, no billing block. A scheduled cancellation can still buy. |
| Expiry | Never. Credits go into `credit_accounts.balance` only, never `subscription_balance`. |
| Spend order | Plan credits first, then top-ups (existing `reserve_generation_credits`). |
| After cancelling | Plan credits expire at period end as before; top-ups stay and remain spendable. |
| Refunds | None (terms + FAQ + purchase dialog). A full refund or lost dispute still claws back the unspent part and blocks further top-ups for that user. |

Code: `supabase/migrations/20261124120000_credit_topups.sql`, `lib/billing/topup.ts`,
`lib/billing/dodo/topups.ts`, `app/api/billing/topup/route.ts`, `app/dashboard/billing/TopUpCard.tsx`.
Tests: `npm run test:billing-topups` (validators + SQL on PGlite, including a side-by-side check that `get_billing_access` is unchanged for every non-ended state).

## Setup (owner)

1. **Dodo test mode**: create one **one-time** product, "CreatVid credit top-up – 4,000 credits":
   $50.00 USD, tax added on top (not tax-inclusive), pay-what-you-want off, regional pricing off,
   no discount, no credit entitlements. Checkout refuses any other configuration.
2. Put its ID in `.env.local` as `DODO_PRODUCT_TOPUP`. It must differ from every plan product.
3. Run the migration `20261124120000_credit_topups.sql` in the **dev** Supabase SQL editor.
4. Test with the checklist below.
5. **Live**: create the same product in live mode; confirm one $500 charge isn't held for review.
6. Run the migration in the **prod** SQL editor **before merging**.
7. Add `DODO_PRODUCT_TOPUP` (live ID) to the Cloudflare build variables, then merge to `main`.

No Worker redeploy: the video executor reads `get_billing_access` through the database.
Until `DODO_PRODUCT_TOPUP` is set, the billing page shows the card but checkout answers
"temporarily unavailable", and plan billing is unaffected.

## What changed for existing users

- `get_billing_access`: an **ended** subscription (cancelled, expired or failed) with no current paid
  term now returns `blocked: false` and `planId: null`. Those users can open the create pages and spend
  remaining credits; the queue ranks them lowest. past_due, on_hold, paused, unpaid-renewal and
  pending-first-payment states are unchanged.
- Billing page: the meter shows plan credits (`subscription_balance`); top-ups get their own line.

## Test checklist (dev, Dodo test mode)

1. Subscribed user buys $50 → +4,000; $500 → +40,000. Plan meter unchanged, top-up line correct.
2. Replay the payment webhook in Dodo → no second grant (`credit_transactions` has one `topup` row per top-up).
3. Close checkout → "Checkout was closed" toast, no credits. Abandon, pay later → granted on webhook or next billing visit.
4. Cancel and let the period end → plan credits 0, top-ups remain, create pages open, a video generates.
5. Failed video → its top-up portion is refunded.
6. Four $500 buys succeed; then the chips show "Daily limit" and the API refuses.
7. Upgrade while holding top-ups → upgrade works, top-ups untouched.
8. Full refund or lost dispute → unspent top-up credits removed, card shows "unavailable".

## Support queries (SQL editor)

```sql
-- A user's top-ups
select id, status, quantity, credits, amount_cents, payment_id, created_at, granted_at, reversed_at, clawed_back
from public.billing_topups where user_id = '<user-uuid>' order by created_at desc;

-- Non-expiring credits (top-ups + legacy) vs plan credits
select balance, subscription_balance, balance - subscription_balance as non_expiring
from public.credit_accounts where user_id = '<user-uuid>';

-- Re-enable top-ups for a user after a resolved dispute (keeps the history row)
update public.billing_topups set status = 'closed' where user_id = '<user-uuid>' and status = 'reversed';
```

A paid top-up that never granted: open the billing page as that user (reconcile runs), or replay the
Dodo `payment.succeeded` webhook. Never insert credits by hand without a ledger row.

## Rollback

Run in the SQL editor. Top-up credits already granted stay in users' balances (they were paid for).

```sql
begin;
create or replace function public.get_billing_access(p_user_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s public.billing_subscriptions; t public.billing_paid_terms; reason text;
begin
 select * into s from public.billing_subscriptions where user_id=p_user_id
 order by (status not in ('cancelled','expired','failed')) desc,period_end desc,observed_at desc limit 1;
 if s.subscription_id is null then return jsonb_build_object('blocked',false); end if;
 select * into t from public.billing_paid_terms where user_id=p_user_id and provider=s.provider
   and starts_at<=now() and ends_at>now() and revoked_at is null order by starts_at desc limit 1;
 if s.status in ('past_due','on_hold','failed') or (s.last_failed_at is not null and (s.last_paid_at is null or s.last_failed_at>s.last_paid_at)) then
   reason:='Payment failed. Update your payment method in Manage billing to resume generation.';
 elsif s.status='paused' then reason:='Your subscription is paused. Resume it in Manage billing.';
 elsif t.id is null then reason:='Generation is paused until a subscription payment is confirmed. Open Manage billing to review your subscription.';
 end if;
 return jsonb_build_object('blocked',reason is not null,'message',reason,'subscriptionId',s.subscription_id,
   'status',s.status,'planId',coalesce(t.plan_id,s.plan_id),'interval',coalesce(t.billing_interval,s.billing_interval),
   'renewalAt',coalesce(t.ends_at,s.period_end),'cancelAtPeriodEnd',s.cancel_at_period_end);
end;
$$;

create or replace function public.reverse_provider_payment(p_provider text,p_payment_id text,p_reason text)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.billing_plan_changes; t public.billing_paid_terms;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_provider||':'||p_payment_id,0));
 insert into public.billing_payment_reversals(provider,payment_id,reason) values(p_provider,p_payment_id,p_reason) on conflict do nothing;
 if exists(select 1 from public.billing_paid_terms where provider=p_provider and payment_reference=p_payment_id) then
   perform public.revoke_paid_credit_term(p_provider,p_payment_id);
 end if;
 select * into r from public.billing_plan_changes where provider=p_provider and payment_id=p_payment_id;
 if r.id is not null then
   select * into t from public.billing_paid_terms where id=r.term_id;
   perform public.revoke_paid_credit_term(t.provider,t.payment_reference);
 end if;
end;
$$;
drop function if exists public.begin_topup_checkout(text,uuid,integer);
drop function if exists public.grant_topup_credits(text,text,uuid,uuid,integer,integer);
drop function if exists public.get_topup_state(uuid);
drop index if exists public.credit_transactions_topup_uidx;
drop index if exists public.credit_transactions_topup_reversal_uidx;
-- Keep billing_topups as the purchase record; drop only if no top-up was ever sold:
-- drop table if exists public.billing_topups;
commit;
```

Then remove `DODO_PRODUCT_TOPUP` and revert the code.

# Credits, payments, and unit economics

Implemented 2026-09-27. No videos, images, speech, music, or renders were generated to produce this assessment. Provider accounts and invoices were not inspected. Calculations are scenarios, not measured profit.

## Plans

| Plan | Monthly | Annual monthly equivalent | Annual payment | Monthly allocation, either interval |
| --- | ---: | ---: | ---: | ---: |
| Starter | $29 | $24 | $288 | 2,900 |
| Creator | $49 | $42 | $504 | 4,900 |
| Pro | $89 | $82 | $984 | 8,900 |
| Ultra Pro | $199 | $192 | $2,304 | 19,900 |
| Ultra Meter 1 | $299 | $282 | $3,384 | 29,900 |
| Standard (legacy) | $39 | $32 | $384 | 3,900 |

Annual billing purchases a year of service, with twelve monthly allocations. Credits do not roll over. Billing terms and monthly credit periods are separate records. Annual discounts are 17.24%, 14.29%, 7.87%, 3.52%, 5.69% and 17.95%, respectively.

Starter and Creator replaced Standard on 2026-10-21 (`20261021120000_add_starter_creator_plans.sql`). Standard is a **legacy** plan (`legacy: true` in `lib/billing/credits.ts`): hidden from every pricing surface and rejected by the subscribe/upgrade routes and the upgrade SQL, but its existing subscribers keep renewing at $39 with 3,900 credits and can upgrade to Creator or above. Prices and credits in SQL come from `billing_plan_credits` / `billing_plan_price_cents`; keep them in sync with `BILLING_PLANS`.

Minimum processing charges are 100 / 180 / 260 credits for 30 / 60 / 90 seconds. The estimator charges the greater of this minimum and its itemized total. Existing all-options moving-low examples remain 125 / 225 / 350 credits. This minimum protects low-priced videos with optional features turned off; it is shown as a separate estimate line. The rate version is saved on the original charge.

## What is implemented

- `create_generation_with_credits` creates the job and reserves its entire quoted cost atomically. An account row lock serializes all balance mutations. The same generation ID cannot debit twice. A failed row insert rolls back the reservation and ledger entry.
- Available balance excludes reserved credits. A database status trigger settles completion or releases a failed reservation in the same transaction. Refunds derive from the original debit, never mutable job cost or client-supplied amounts. Completed jobs cannot be refunded by late failure callbacks.
- All creation families and history retries use the shared transaction. Retries use new job IDs and a new quote. Authenticated browser clients cannot mutate generation, billing, or profile state directly. Server actions bind writes to the verified user. The Auth trigger and verified callback create/synchronize identity profiles through trusted paths.
- `recordVerifiedPaidTerm` is a server-only integration boundary, not an exposed action or webhook. It records a paid term once per provider/payment reference. Changed duplicate payloads and overlapping terms are rejected. A monthly term creates one allocation; an annual term creates twelve. Dodo uses the signed webhook adapter and transactional payment-reversal wrappers; there is no public manual credit grant.
- Anniversary dates derive from the original UTC date: January 31 → February 28/29 → March 31. Skipped months do not accumulate. The paid provider end timestamp bounds the last allocation. Monthly/annual term end timestamps accept up to one day's variation for provider timezone/DST boundaries.
- Balance reads and reservations refresh due periods transactionally. `workers/credit-scheduler.ts` also processes due accounts every 15 minutes via a dedicated Cloudflare Cron Trigger in bounded batches. No generation APIs are called by this job. If the Cloudflare credit scheduler is not deployed, lazy refresh still enforces the same entitlement rules.
- Unpaid renewals create no new term. Cancellation at term end does not revoke already-paid access. A verified full reversal calls `revokeVerifiedPaidTerm`, expiring available subscription credits and disabling future allocations. Refunds for expired/revoked allocations do not resurrect those credits; a zero-credit refund statement records the expired portion. Legacy credit portions remain refundable.
- Existing balances are retained as non-expiring legacy credits. Previous plan labels are preserved in storage but are not treated as verified paid entitlements. Historical balance inconsistencies are not silently rewritten.
- Dodo hosted checkout and customer portal are enabled in the UI. Authenticated POST creates sessions; verified webhooks grant paid terms. Missing provider configuration returns an error. No redirect can grant credits. See [Dodo setup](dodo-setup.md).

## Cost model and evidence

Run `npm run billing:margin` to recalculate locally. `--json` on the underlying script prints all modeled combinations. The model uses actual estimator charges and actual scene-count rules (5/6/9). It checks all four plans, both billing intervals, durations, visual qualities, and option combinations. It is a planning tool, separate from customer billing.

Public sources checked on 2026-09-27:

- [Replicate P-Video](https://replicate.com/prunaai/p-video): $0.02/output-second at 720p, $0.04 at 1080p, draft disabled. Includes starting FLUX images separately. Clip seconds follow the code's rounded, capped per-scene duration.
- [Replicate P-Video Avatar](https://replicate.com/prunaai/p-video-avatar): $0.025/output-second at 720p, $0.045 at 1080p. Both avatar and talking-character paths use this model. Output/audio duration can differ from the selected duration.
- [Replicate pricing](https://replicate.com/pricing): FLUX schnell $0.003/image.
- [Replicate FLUX.2 launch pricing](https://replicate.com/blog/run-flux-2-on-replicate): Pro $0.015 + $0.015 per processed megapixel. [BFL's FLUX.2 pricing](https://bfl.ai/pricing?category=flux.2) lists Pro from $0.03, Max from $0.07, with additional megapixel charges. Max uses BFL's public price as a proxy, not a verified Replicate invoice. Exact Replicate defaults/resolution and current account billing must be reconciled before promising margins.
- [ElevenLabs API pricing](https://elevenlabs.io/pricing/api): expressive TTS $0.10/1,000 characters; Turbo/Flash $0.05/1,000; music $0.15/minute; Scribe $0.22/hour. The model conservatively budgets expressive TTS even for Turbo paths. Transcription remains in cost when voice is enabled but captions are off.
- [Remotion license FAQ](https://www.remotion.dev/docs/license/faq): eligible individuals/teams of up to three may use the free license, including SaaS automation. Otherwise the Automators company license is $0.01/render with a $100/month minimum. The model includes $0.01 per render conservatively; any monthly minimum shortfall is additional fixed overhead, not another $100 on top of per-render charges.

| Assumption | Baseline | Stress |
| --- | ---: | ---: |
| Image output | 1 MP | 2 MP |
| Narration per video minute | 1,000 characters | 1,600 characters |
| Script + voice-direction allowance/minute | $0.02 | $0.04 |
| AWS render + storage + queue allowance/minute | $0.12 | $0.30 |
| Extra paid work/retry reserve | 20% | 50% |
| Payment fee assumption, per payment | 4.5% + $0.40 | 6% + $0.50 |
| Presenter billed duration relative to selection | 100% | 120% |

Payment fees use Dodo’s published base card fee plus subscription billing, with international fees in stress; see [Dodo pricing](https://dodopayments.com/id/pricing). These are scenarios, not an account-specific quote, and omit fee-on-tax effects, premium payment methods, recovery/refund/dispute/payout extras. Annual fixed fees are allocated across twelve months. Render/queue/storage and LLM amounts are explicit allowances, not measured or guaranteed prices. The retry reserve also helps cover failed jobs refunded to customers after providers charged us; repeated expensive failures can exceed it.

Talking-character estimates conservatively allow per-scene Max images and twice the narration work for manual voice. Native-voice mode does not separately charge ElevenLabs TTS. This intentionally overestimates some individual paths.

## Estimated contribution, full utilization

The table uses the entry plan, Starter annual: $24 / 2,900 = $0.008276 per credit. Starter annual is also the lowest revenue per credit of the public plans (legacy Standard annual is $0.008205); every plan's worst case is in the second table. These are 60-second videos with voice, music, and captions. Service cost includes the retry reserve; margin also deducts modeled payment fees. The model includes no assumed profit from unused credits.

| Mode | Credits | Baseline service cost | Baseline contribution margin | Stress contribution margin |
| --- | ---: | ---: | ---: | ---: |
| Stock / gameplay | 225 | $0.48 | 69.3% | 40.4% |
| Moving low | 225 | $0.51 | 68.2% | 38.9% |
| Moving high | 450 | $0.70 | 76.6% | 56.2% |
| Moving ultra | 700 | $0.99 | 78.3% | 61.1% |
| Full AI 720p | 825 | $2.14 | 64.0% | 47.0% |
| Full AI 1080p | 1,425 | $3.87 | 62.6% | 47.2% |
| Avatar 720p | 975 | $2.28 | 67.1% | 48.0% |
| Avatar 1080p | 1,575 | $3.72 | 66.8% | 48.9% |
| Character 720p | 1,050 | $2.91 | 61.9% | 38.2% |
| Character 1080p | 1,650 | $4.35 | 63.5% | 42.6% |

Across all modeled valid configurations after the minimum charge, lowest margins:

| Plan | Baseline minimum | Stress minimum |
| --- | ---: | ---: |
| Starter | 55.4% | 27.2% |
| Creator | 56.8% | 29.6% |
| Pro | 59.5% | 34.1% |
| Ultra Pro | 61.2% | 36.9% |
| Ultra Meter 1 | 60.4% | 35.5% |
| Standard (legacy) | 55.1% | 26.7% |

These minima are talking-character cases; the original underpriced bare stock/moving options are now protected by the minimum processing charge. Before that change, stressed 90-second bare stock could model at a loss.

Conclusion: the proposed plans can cover modeled variable costs, but 70% margin is not assured for every mode. For example, the baseline 60-second full-AI 1080p case would require about 1,844 credits on Starter annual instead of 1,425 to achieve 70% after modeled fees. Retain the current premium rates as a commercial choice, or raise them before promising a 70% target.

Net operating profit is contribution less fixed hosting/provider subscriptions, any license minimum shortfall, support, customer acquisition, payroll, taxes and other overhead. As an illustration only, at $24/month and 55.4% contribution, each fully utilized Starter annual account contributes about $13.30/month. $300/month of fixed overhead would require about 23 such active accounts before acquisition/payroll costs. Stress margins require more. Unbounded retention, downloads, previews, repeated synthesis, provider price changes, and higher failure rates can invalidate these allowances.

## Integration and rollout

1. Apply `20260927120000_harden_credit_lifecycle.sql` in staging, then deploy the matching app and dedicated Cloudflare credit scheduler together. Pause new submissions during rollout; old code's direct generation inserts are intentionally revoked. The migration is checked in, not automatically applied to a remote database.
2. Existing migrations are tested in a fresh in-memory PostgreSQL database. Audit any historical duplicate generation debits before applying: the new unique index intentionally fails rather than silently dropping financial records. Reconcile historical statements against balances separately.
3. Deploy `wrangler.credit-scheduler.jsonc` with the two Supabase secrets as described in [Dodo setup](dodo-setup.md). No Inngest registration is required. Reads and generation reservations independently handle renewal/expiry. The video orchestration is unchanged.
4. Follow [Dodo setup and rollout](dodo-setup.md): eight products, secrets, hosted checkout, signed webhook endpoint, and the additional `20260927130000_add_dodo_payments.sql` migration. A redirect and subscription activation alone never grant credits.
5. Dodo payment reversals use tombstones so an out-of-order success cannot reinstate revoked credits. Duplicate grants and overlapping terms are rejected. Monitor webhook failures and reconcile older billing cycles that cannot be matched automatically.
6. Immediate higher-tier upgrades charge the full price difference within the same billing cadence. Verified payment grants only the credit difference and aligns future monthly anniversaries and the renewal date with Dodo’s new billing cycle, without resetting consumed credits. Downgrades/cadence changes are blocked. Partial-refund credit adjustments, discounts, trials and top-ups remain unsupported. The customer portal supports billing management; keep its subscription-update setting off. See [Dodo rollout checks](dodo-setup.md#upgrade-and-payment-recovery-acceptance-checks).
7. Before launch, verify multi-connection contention on staging PostgreSQL. PGlite tests execute real SQL, role permissions and transactions, but serialize connections. Unit tests are not evidence of production load behavior.
8. Future operational reconciliation should include interrupted dispatch/running jobs, actual provider invoices and retries, and cached/rate-limited voice previews. The existing workflow dispatch has no transactional outbox; an ambiguous dispatch response can still cause provider work after the app marks a job failed. The terminal charge guard prevents completing a refunded job, but does not cancel external work already underway.

## Verification

- `npm run test:billing`: database lifecycle/permission scenarios, Dodo signature/payment validation, mocked Cloudflare scheduler execution and exhaustive modeled price combinations. No remote DB or generation APIs.
- `npm run billing:margin`: reproducible offline cost report.
- `npx tsc --noEmit`: typed database, server actions, billing pages, and scheduler.
- Targeted ESLint on changed application, billing, and test files.

No production migration, purchase, subscription, or media generation is performed by these commands.

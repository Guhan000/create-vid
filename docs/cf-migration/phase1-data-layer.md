# Phase 1: data layer (done 2026-12-20)

Every table query and database function call in the app now goes through `lib/db/`. It still runs on Supabase, with the same queries, so the app behaves the same. Later phases change what's behind these functions, not the 50+ files that call them.

## What's where

| Module | Tables / functions | Functions |
|---|---|---|
| `lib/db/client.ts` | `DbClient` (the Supabase client callers already had) + result types | – |
| `billing.ts` | `billing_*` (8 tables) + checkout, upgrade, paid-term, reversal, sync, access, top-up functions | 38 |
| `credits.ts` | `credit_accounts` + refresh, reserve (`create_generation_with_credits`), refund | 6 |
| `video-generations.ts` | `video_generations` | 18 |
| `scheduled-posts.ts` | `scheduled_posts`, `scheduled_post_targets` + create/recompute functions | 18 |
| `social-accounts.ts` | `social_accounts` | 13 |
| `product-references.ts` | `product_references` | 5 |
| `video-jobs.ts` | `video_generation_jobs` | 4 |
| `affiliate.ts` | `referral_attributions` | 4 |
| `asset-reviews.ts` | `video_asset_reviews` | 3 |
| `rate-limits.ts` | `consume_tool_rate_limits` | 1 |
| `profiles.ts` | `profiles` | 1 |

111 functions in total. Each one holds the exact query its caller used to run inline and returns the same `{ data, error }` (or `count`) result, so callers' error handling didn't change. Functions that used `throwOnError()` still throw.

## Rules

- **No `.from("…")` or `.rpc("…")` outside `lib/db`.** ESLint enforces it (`eslint.config.mjs`, `no-restricted-syntax`). Need a new query? Add a function to the right module.
- **Every function states its return type** (`DbOne`, `DbMaybe`, `DbMany`, `DbWrite`, `DbCount`, `DbRpc` in `client.ts`). Inferred Supabase builder types are huge: with them, `next build` ran out of memory while TypeScript wrote declaration signatures (8 GB and still crashing, even for one small file). With stated types it builds in the same time as `main`. The stated types are also the contract the D1 versions have to meet.
- Reads of chosen `video_generations` columns take a typed list, e.g. `getVideoGenerationFields(db, id, ["scenes", "production_plan"])`, which returns `Pick<Row, …>`. A misspelt column is a type error.
- Callers pass the client they already used: the user-scoped one (RLS) or the service-role one. Nothing changed about which client runs which query.

## Checks run

| Check | Result |
|---|---|
| No direct query left outside `lib/db` | 0 (grep + the new lint rule) |
| `tsc --noEmit` | 0 errors |
| `next build` | passes; TypeScript 65 s (`main`: 68 s); 174 static pages, same as `main` |
| ESLint | passes. The design-token check still reports 13 warnings in `CaptionPickerContent.tsx` / `PricingPlans.tsx`, the same on `main` |
| Workers bundle (esbuild) | social-scheduler, credit-scheduler, video-executor all bundle; executor size +0.8 KB |
| 49 test files | same 8 failing as on `main` (UI text, billing lifecycle/provider-flow/ui, pipeline-v2), all others pass. `scheduling-contract` checked source text for the function names, so it now looks for the `lib/db` calls plus the function names inside `lib/db`. `quality-pipeline` crashed once with a segmentation fault during the full run and passed 3 of 3 on its own: a flaky native crash, not this change |

## Notes for the D1 phases

These spots depend on Postgres features the D1 versions must replace explicitly:

1. **`auth.uid()` inside SQL.** `createScheduledPostWithTargets` and `recomputeScheduledPostStatus` are called with the user-scoped client from the schedule page, and the SQL reads the user from the session. The D1 versions need the user id as an argument.
2. **RLS as the owner check.** The six OAuth callbacks update a `social_accounts` row by id with the user-scoped client. The id comes from a lookup filtered by `user_id`, so it's safe today, but the D1 version should also filter by `user_id`.
3. **Rows created inside a database function.** New `video_generations` rows are inserted by `create_generation_with_credits` together with the credit hold (one transaction). The D1 version has to do both in one atomic batch.
4. **Triggers.** `video_generation_finalize_credits` and `video_generations_clear_queue_state` fire on `video_generations` updates. In D1 they become explicit steps inside `updateVideoGeneration` and the status-changing functions.
5. **`throwOnError`, `count`, `abortSignal`.** Kept as they were. A D1 version must throw where the Supabase one throws, return `count` for the head-only counts, and honour the abort signal option in the two credit-scheduler sweeps and the credit refresh.

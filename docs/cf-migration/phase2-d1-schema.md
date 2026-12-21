# Phase 2: D1 schema (done 2026-12-20)

The 21 CreatVid tables as a Cloudflare D1 (SQLite) migration. Nothing is connected or switched on:
no D1 database was created, no wrangler config changed, and the app still runs on Supabase.

## Files

| File | What it is |
|---|---|
| `db/migrations/0001_app_tables.sql` | the D1 schema: 21 tables, 32 indexes, 11 triggers (594 lines). **Generated, do not edit by hand** |
| `scripts/cf-migration/generate-d1-schema.mjs` | builds it from `supabase/migrations` (applied to PGlite, read back with `phase0-check.sql`). `--check` fails if the file is stale |
| `tests/cf-migration/d1-schema.test.mjs` | 11 offline tests: Postgres = PGlite, D1 = `node:sqlite` in memory |
| `package.json` | `npm run test:cf-migration` = generator `--check` + the tests |

When a new Supabase migration lands on `main`, re-run `node scripts/cf-migration/generate-d1-schema.mjs`.
`npm run test:cf-migration` fails until you do. The generator also stops with an error when a
migration adds something it can't translate safely: a new JSON-shape or regex check, a new
Postgres trigger, or an unknown type. Those need a line written by hand in the generator.

## Type mapping

| Postgres | D1 | Notes |
|---|---|---|
| uuid, text | TEXT | ids stay the same strings, so user UUIDs carry over unchanged. The D1 code checks uuids and writes them lower case, like Postgres (Phase 3b) |
| timestamptz | TEXT | ISO-8601 UTC, `2026-12-20T10:00:00.000Z`. Text sorts in time order only if every value uses this exact format, so the import (Phase 6) and the D1 code (Phase 3) must write it |
| jsonb, json | TEXT + `CHECK (json_valid(...))` | |
| text[] (`social_accounts.scopes`, `product_references.angle_object_keys`) | TEXT holding a JSON array, `CHECK (json_type(...) = 'array')` | |
| boolean | INTEGER 0/1 + `CHECK (... IN (0, 1))` | the D1 code converts to true/false |
| integer, smallint, bigint | INTEGER | |
| numeric (`video_duration_secs`, `music_duration_secs`, `provider_cost_usd`) | REAL | `provider_cost_usd` was numeric(10,4). As REAL it is no longer rounded to 4 decimals; it is only used for reporting |
| `default now()` | `strftime('%Y-%m-%dT%H:%M:%fZ','now')` | |
| `default gen_random_uuid()` | a random UUID v4 expression | the D1 code will normally pass `crypto.randomUUID()` |
| `default now() + '2 hours'` | `strftime(..., '+2 hours')` | `billing_topups`, `billing_plan_changes`, `billing_checkout_attempts` |
| FK to `auth.users(id)` | FK to `"user"(id)` | Better Auth's user table, created in Phase 4 |

Every table is `STRICT`, so D1 rejects a value of the wrong type, as Postgres does.

## What is kept from Postgres

- **All 146 CHECK rules**, all primary keys, unique keys and foreign keys (with the same
  `ON DELETE CASCADE / SET NULL`), and all 32 indexes, including partial unique indexes like
  "one debit per generation" and "one signup bonus per user". Same names as in Postgres.
- About 120 checks translate mechanically (lists, ranges, lengths). 25 use jsonb operators or
  regular expressions; those are written by hand in the generator (`CHECK_OVERRIDES`).
- **updated_at triggers** on the 5 tables that had them.
- **Triggers**, ported where they're plain SQL:
  - `video_generations_clear_queue_state`: a generation that isn't running loses its queue state.
  - From `video_generation_finalize_credits`:
    - "completed is immutable", "failed can't become completed" and "a refunded generation can't
      complete" block the update.
    - Completing a generation settles its debit.

## What moves elsewhere

| Postgres | Goes to |
|---|---|
| The rest of `finalize_generation_credits`: `refresh_credit_account` and, when a generation fails, `refund_generation_credits` | Phase 3 D1 code, in the same batch as the status change |
| `on_auth_user_created` (creates the profile row) | Phase 4, Better Auth's user-create hook |
| The 29 SQL functions (`create_generation_with_credits`, billing functions, scheduling RPCs) | Phase 3 |
| Row-level security | Phase 3 repository functions, which always filter by `user_id` |

16 of 21 tables have a NOT NULL `user_id` (tested). The other five: `profiles` is keyed by the user
id itself, and `billing_webhook_events`, `billing_payment_reversals`, `tool_rate_limits` and
`video_generation_jobs` are service-only.

## Tests (`npm run test:cf-migration`, about 6 s, offline)

1. The migration file equals what the generator builds from `supabase/migrations` today.
2. Structure matches Postgres:
   - same tables and columns in the same order
   - same NOT NULLs and which columns have defaults
   - same primary keys, foreign keys with their ON DELETE actions, unique keys and index names
   - same unique and partial flags on indexes
   - within D1 limits: at most 100 columns per table, at most 100 KB per statement
3. Every user-data table has a NOT NULL `user_id`.
4. **Differential check test:**
   - Every CHECK rule runs in both engines, Postgres (PGlite) and SQLite, on the same candidate
     rows: 4,298 rows over all 146 rules.
   - JSON values are the valid shapes plus every key removed or replaced with a wrong type, two
     levels deep.
   - Both engines must accept or reject each row alike, and every rule must get some rows it
     accepts and some it rejects.
   - The test is sensitive: weakening one status list and one character rule made it fail on
     exactly those two rows.
   - It found one real gap, now fixed: SQLite reads JSON `true` as `1`, so `{"version": true}`
     passed in D1 but not in Postgres. JSON number comparisons now also check the JSON type.
5. Defaults: UUID v4 ids, ISO timestamps, the same JSON and text defaults as Postgres, and
   `expires_at` = +2 h.
6. Type and JSON enforcement: the wrong type is rejected, bad JSON is rejected, a boolean of 2 is
   rejected, a non-array `scopes` is rejected, and an unknown user is rejected by the foreign key.
7. `updated_at` is set to now() on every update, even one that sets it (as `set_updated_at()` does).
8. Foreign keys: deleting a video deletes its posts and targets; deleting a social account or a
   credit transaction sets the link to NULL; deleting a user deletes the profile.
9. Partial unique indexes: debit, refund and signup bonus at most once each; NULL references are
   allowed more than once; one account without a `platform_account_id` per platform.
10. Queue state is cleared on insert and on update when the status isn't `running`.
11. Completion guards and settlement, including that only the owner's debit is settled.

## Known differences (accepted)

- Size limits on the AI plan and settings columns (16 KB and 256 KB): Postgres measured the
  compressed jsonb size, D1 measures the JSON text in bytes. Rows near the limit could fail in D1
  where Postgres accepted them. Prod's largest row is 17 KB (Phase 0), so nothing is near the
  256 KB limit. The import (Phase 6) reports any row that fails.
- `music_settings_palette_check` was `NOT VALID` in Postgres, so old rows were never checked.
  D1 checks every row; the import reports any row that fails.
- `provider_cost_usd` is REAL instead of numeric(10,4) (see above).
- `video_generations` has 90 columns. D1 allows 100 columns and 100 bound parameters per
  statement, and a full-row write binds one per column plus its filters. So there's room for
  5 more before new fields have to go into a JSON column or a side table. The structure test
  fails past 95.
- D1 refuses LIKE/GLOB patterns over 50 bytes. The `product_references` object-key check is
  written with `substr` / `rtrim` for that reason (Phase 3b fix), and the structure test checks
  every pattern.

## Notes for later phases

- Better Auth's `user` table must exist before any row is inserted (all foreign keys to users
  point at it). Phase 4 adds it as `0003_auth.sql` (`0002_d1_support.sql` holds the Phase 3 lock tables); SQLite allows
  the foreign key to be declared first.
- D1 enforces foreign keys. The Phase 6 import must insert parents first: `user`, then
  `billing_paid_terms`, `credit_periods`, `credit_transactions`, `video_generations`, then
  posts and targets. Or it can use `PRAGMA defer_foreign_keys = on` per batch.
- Timestamps from Postgres (`2026-12-20 10:00:00.123456+00`) must be normalised to the ISO format
  above on import.

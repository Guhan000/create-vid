# Phase 3b: D1 behind every `lib/db` function

Done 2026-12-20 on `cf-migration`. Nothing calls it yet: the app still runs on Supabase, and
`DB_BACKEND` is read by no caller until the client factories are switched in Phases 4–5.

## How it works

Every `lib/db` function already took a supabase-js client (`DbClient`) and built its query with
`.from()` / `.rpc()`. Instead of writing a second copy of each of the 111 functions, the D1
backend is a **supabase-js client whose `fetch` is answered by D1**:

```
lib/db function ──> supabase-js (builds the PostgREST request, reads the response)
                        │ fetch
                        ├─ Supabase today: HTTPS to PostgREST → Postgres
                        └─ D1: createD1RestFetch → lib/db/d1/rest.ts → D1 (no network)
```

- The `lib/db` functions are **unchanged**. One code path builds every query for both backends.
- supabase-js still makes the `{ data, error, count, status }` result. So `.single()` (PGRST116
  on no rows), `.maybeSingle()` (null), `throwOnError()` and `abortSignal()` behave exactly as
  before, because the same library code handles them.
- `lib/db/d1/rest.ts` implements the part of PostgREST that `lib/db` uses: select lists, `eq` /
  `neq` / `gt(e)` / `lt(e)` / `in` / `is` / `not` / `or`, `order` (Postgres NULLS order),
  `limit`, head counts, single-object responses, insert / upsert (merge or ignore duplicates)
  / update / delete with or without `RETURNING`, and `rpc`. **Anything else is refused** (error
  PGRST100), so a new query shape on `main` fails loudly in the tests instead of being half-done.
- `rpc()` goes to the Phase 3 ports (credits, billing, scheduling, rate limits). PostgREST's
  "no function with these arguments" check is kept (`RPC_ARGS`, generated).
- **A status change of `video_generations`** (any update whose body has `status`) runs the
  credit side of the Postgres trigger `video_generation_finalize_credits`: settle on complete,
  refund on fail, guards. It runs in the same atomic batch, and retries if the status moved
  meanwhile.
- **Row-level security.** `createD1Client(db, { userId })` makes a user's client. It gets exactly
  what the Postgres grants and policies give that user (`USER_ACCESS`, generated from the
  migrations): owner-only rows, "permission denied" for server-only tables and functions, and the
  RLS error for rows written for someone else. `userId: null` is the service client
  (= service_role).
- Errors come back with Postgres's codes: `P0001` for raises (topups.ts checks this one),
  `23505` / `23503` / `23514` / `23502` for constraints, `22P02` for a bad uuid, `42501` for
  access, `PGRST204` for an unknown column. Only `P0001` is checked by a caller today.

## Files

| File | What |
|---|---|
| `lib/db/d1/rest.ts` | request parser, D1 executor, PostgREST responses and error codes |
| `lib/db/d1/client.ts` | `createD1Client(db, { userId })`: the `DbClient` lib/db functions take |
| `lib/db/backend.ts` | `getDbBackend()`: reads `DB_BACKEND` (`supabase` default, or `d1`) |
| `lib/db/d1/columns.ts` (generated) | now also `PRIMARY_KEYS`, `USER_ACCESS`, `UPDATED_AT_TABLES`, `RPC_ARGS`, `USER_RPCS`, and a `uuid` column kind |
| `tests/cf-migration/pg-rest.mjs` | the Supabase reference: the same requests answered by PGlite the way PostgREST does, under the real roles, grants and RLS |
| `tests/cf-migration/d1-rest-parity.test.mjs` | every `lib/db` function on both backends |
| `tests/cf-migration/d1-rest-parser.test.mjs` | the parser on real supabase-js requests, expectations written by hand |
| `tests/cf-migration/parity-common.mjs` | engines + normalisation, shared with the Phase 3 parity test |

## Tests (`npm run test:cf-migration`, about 2 minutes, offline)

1. **lib/db parity (6 tests).** Five scenarios call the real `lib/db` functions through
   supabase-js on both backends: video reads, video writes with credits, social accounts and
   scheduling, billing tables, and the small tables. Every step's data, count, HTTP status and
   error code (and message, where the text is the same) must match. So must all 21 tables
   afterwards. The scenarios cover happy paths, misses, bad input, constraint errors and
   signed-in users reading or writing other users' rows. A sixth test fails if any exported
   `lib/db` function (all 111) is not called by a scenario.
2. **Parser (7 tests).** The parity test shares the parser between both backends, so a parser
   mistake could hide there. These pin the parsed form of real supabase-js requests, and check
   that unsupported shapes are refused.
3. **Races (2 new, 13 in all).** Complete vs fail racing through `update()` ends one way with
   matching credits. Ten parallel claims of one pending target: exactly one wins.
4. **Mutation check.** Eight deliberate breaks of `rest.ts` were each caught by the tests:
   SQLite's NULL order, dropped RLS filter, `IN` list cut short, `IS NULL` ignored, upsert not
   merging, uuid not normalised, `updated_at` not set to now, status change without credits.
   The first one was missed at first: the Postgres reference took its NULL order from the shared
   parser. It now uses Postgres's own default, and the parser test pins the parser.

Also checked: `tsc` clean, ESLint clean, `next build` passes.

## Fixed in earlier phases' output (found by these tests)

- **Product uploads would have failed on D1.** The object-key CHECK on `product_references`
  became three ~880-byte GLOB patterns. Real D1 refuses LIKE/GLOB patterns over 50 bytes
  ("pattern too complex"). The Phase 2 tests used `node:sqlite`, which has no such limit. The
  check is now written with `substr` / `rtrim` / `length` (same rule). A schema test fails on any
  pattern over 50 bytes.
- **`updated_at`** is now always set to now() on update, as Postgres's `set_updated_at()` does.
  The Phase 2 trigger let an update keep its own value.
- **uuid columns** are checked and lower-cased like Postgres's `uuid` type. A bad id gives
  `22P02` instead of silently matching nothing, and an upper-case id still finds its row.
- **Bound parameters.** D1 allows 100 per statement, and a full `video_generations` write binds
  about 92 (90 columns). The schema test now fails past 95 columns, not 100.

## Differences callers will see

- **Timestamps**: `2026-12-20T10:00:00.000Z` instead of `2026-12-20T10:00:00.123456+00:00`
  (same instant, millisecond precision).
- **Constraint error messages**: same codes, different text. Postgres names the constraint, and
  SQLite's text is kept in `details`. No caller reads them.
- **Rows updated by one multi-row statement** are visited in a different order. This shows only
  where each row's side effect depends on the order: refunds from one sweep that fails several
  stalled videos get their `balance_after` values in a different order. Totals are the same.
- **`maybeSingle()` / `single()` writes matching more than one row** are rolled back, as
  PostgREST does. No `lib/db` function can match more than one (they filter by primary key).

## Next: Phase 4 (auth)

To switch a caller to D1 it needs a client from `createD1Client(env.DB, { userId })`:
- `userId` from the Better Auth session where the caller uses the user-scoped Supabase client
  today;
- `null` where it uses the service client (`lib/supabase/admin`).

That wiring belongs with the session work in Phase 4 (app) and Phase 5 (Workers). Better Auth's
tables arrive as `db/migrations/0003_auth.sql`.

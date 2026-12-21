# Phases 5b + 6: session bridge and copy tools

Built 2026-12-20 on branch `cf-migration`, uncommitted. Nothing changes while `DB_BACKEND` is unset
or `supabase`: the bridge exists only in the Better Auth instance (D1 builds), and the copy tools
are scripts nobody runs except by hand.

## Phase 5b: the session bridge

**Problem.** At cutover, everyone signed in today has a Supabase session cookie that the new login
system can't read. Without the bridge they would all be signed out (Phase 0: about 263 people
used their session in the last 30 days).

**What happens.** For a set window after cutover (`SUPABASE_BRIDGE_UNTIL`, an ISO date,
planned as cutover + 30 days), a visitor with no new session but an old Supabase cookie:

1. **Page visit** (`/dashboard/...`): the middleware sends them once to
   `GET /api/auth/supabase-bridge?next=<the page>`.
2. **Public page**: the browser helper calls `POST /api/auth/supabase-bridge` before it first asks
   "who is signed in?".
3. The bridge asks **Supabase Auth itself** whether the cookie's session is valid. It refreshes the
   session once if the access token has expired, as the old app did.
4. If the Supabase user exists in D1 with the same id (the import keeps ids) and the same email,
   it creates a normal Better Auth session (60 days) and goes back to the page.
5. **In every case** the old Supabase cookies are deleted and a 10-minute `cv_bridge_tried`
   marker is set. Each browser is bridged at most once, and no redirect loop is possible.

**Refused (old cookies dropped, nobody signed in):** a forged or revoked session, an expired one
that Supabase won't refresh, a malformed cookie, a user missing from D1, an email that differs
between Supabase and D1, and anything after the window. A user who is already signed in to Better
Auth is left alone.

**Needs during the window:** the Supabase project must stay up (Auth only: the data is not read).
If Supabase is paused or gone, the bridge simply fails safe: people sign in again with a magic
link or Google.

| File | What |
|---|---|
| `lib/auth/supabase-bridge.ts` | Better Auth plugin: the endpoint, cookie names, window check, loop marker |
| `lib/auth/supabase-bridge-verify.ts` | Reads the `sb-<project>-auth-token` cookie (base64 or plain, split into `.0/.1` chunks), asks Supabase Auth, refreshes once. It decodes the cookie itself: `@supabase/ssr` throws in the background on a malformed cookie, which crashed the process in testing |
| `lib/auth/better-auth-config.ts`, `better-auth.ts` | `supabaseBridge` option; on only when `SUPABASE_BRIDGE_UNTIL` and the Supabase URL + anon key are set |
| `lib/supabase/middleware.ts` | the one-time redirect for signed-out page visits |
| `lib/auth/browser.ts`, `browser-better-auth.ts` | public pages: an old cookie counts as "maybe signed in"; one POST to the bridge before the first session check |

**Tests** (`tests/cf-migration/d1-bridge.test.mjs`, 10). These run the real supabase-js code
against a local stand-in for Supabase Auth, and cover:
- a valid session is bridged;
- an expired one is refreshed, then bridged;
- a big session split into chunks;
- forged, revoked and malformed cookies, which never reach Supabase;
- a user missing from D1, or with a different email;
- after the window;
- already signed in;
- the GET redirect, including refusing off-site `next`;
- no endpoint without settings;
- cookie names and the loop guard.

Mutation check: skipping the email check, ignoring the window, keeping the old cookies, or
trusting the token without asking Supabase each make the tests fail.

**Checked in the real app** (local `next dev` with D1, plus a local stand-in for Supabase Auth):
- A request carrying only an old cookie to `/dashboard/billing?tab=x` → bridge → back to
  `/dashboard/billing?tab=x`, signed in as the right user, old cookie deleted.
- A forged cookie → no session; the visitor ends on the sign-in page as normal.

## Phase 6: the copy tools

Three scripts, all keeping user ids. The data holds personal information, so files live only in
gitignored `tmp/`, are written owner-only, and reports print table names, keys and column names
only, never values.

| Script | What it does | Who runs it |
|---|---|---|
| `scripts/cf-migration/export-supabase.mjs --out tmp/...json` | **Read-only.** Every app table (all columns, 1000 rows a page, checked against an exact count), plus users from the Auth admin API: id, email, confirmed or not, dates, provider, name/avatar, identities. No sessions, password hashes or tokens | you (it needs the service-role key) |
| `scripts/cf-migration/import-d1.mjs --export … --out tmp/...sql` | Offline. One SQL file: Better Auth `user` rows, plus `account` rows for Google links, then all app rows in foreign-key order, every value encoded exactly as the app stores it. `--apply-local` loads it into the local d1-dev database instead (one transaction); `--reset` empties the copied tables first (dev re-runs only) | you or me |
| `scripts/cf-migration/verify-d1.mjs --export … --dump/--local/--rehearse` | Offline. Compares every row and column with the export: nothing missing, nothing extra, users and Google links match. Prints a credits / subscriptions / videos summary for both sides. `--rehearse` = migrations + import into a throwaway in-memory D1, timed (Phase 8) | you or me |

**Fix after the owner's prod rehearsal (2026-12-20):** the rehearsal copied 772 users 1:1 but 0
Google links (Phase 0 counted 455). Supabase's user *list* has no identities, so the export now
reads every user again by id (8 at a time), prints the count per sign-in method, and stops if any
user has none. The verify summary now shows `googleLinks` on both sides. The export also gained
`--check-idle` and `--require-idle` for the cutover.

**How users are mapped:**
- **Same id.** Email lower-cased (Better Auth looks emails up in lower case).
- `emailVerified` follows Supabase's `email_confirmed_at`. The 114 never-confirmed users become
  verified on their first magic-link sign-in.
- `signupProvider` comes from Supabase; name and avatar from the user metadata.
- Each Google identity becomes an `account` row (`providerId` "google", `accountId` = Google's
  user id).
- Email identities need no row: Better Auth's magic link doesn't create one (checked).

**Safety stops:**
- A user without an email.
- A column in the export that D1 doesn't have, or a D1 column missing from the export.
- A row over D1's 100 KB statement limit.
- Text with a NUL character.
- An output path outside `tmp/`.

**Supporting changes:**
- The D1 layer and the test Postgres stand-in now understand `.range()` (limit + offset), so the
  export can page.
- `apply-local-d1.mjs` exports `openLocalDevD1()`.
- A quote-aware SQL splitter reads `wrangler d1 export` dumps.

**Tests** (`tests/cf-migration/d1-copy.test.mjs`, 11). A local "Supabase" (the real migrations in
PGlite, reached through supabase-js) holds awkward data in all 21 tables:
- quotes, `;` and `--` at line ends, emoji, backslashes;
- microsecond timestamps, nested JSON, arrays;
- one user per case: unconfirmed, Google-only, both, no credit account, and a mixed-case email.

What is checked:
- Export → import → verify is 1:1; paging at one row per page gives the same export.
- A `wrangler d1 export`-style dump verifies.
- Every stored value has the app's format.
- The app reads the copy the same as Supabase, including paging.
- Nine kinds of tampering are each caught.
- Reports leak no values.
- The safety stops work.

Mutation check: verify comparing nothing, timestamps stored in Postgres format, emails not
lower-cased, extra rows ignored, unconfirmed users marked verified, or Google links dropped each
make the tests fail.

**Timing at prod size** (synthetic: 800 users, 1,500 transactions, 270 large videos):
- export from local PGlite 0.5 s;
- 9.7 MB of SQL built in 0.15 s;
- applied to an in-memory D1 in 20 s;
- verified in 0.7 s.

Prod is about this size (Phase 0: 19 MB database), so the copy is not what sets the maintenance
window. The real numbers come from the Phase 8 rehearsal.

## Also changed

- `wrangler.jsonc` `env.d1-dev`: the Email Service binding `EMAIL`, restricted to
  `no-reply@creatvid.com`.
- Outside production, the sign-in link is also printed to the console, so local sign-in works
  without real email.

All checks after this round:
- `npm run test:cf-migration`: 11 parts, all green, about 3 minutes, offline.
- tsc and ESLint: clean.
- `next build` passes on both backends with identical route modes.
- The Supabase build contains no Better Auth or bridge code.

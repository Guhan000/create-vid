# Phases 4 + 5: Better Auth on D1, and the Workers on D1

Built together on 2026-12-20, on `cf-migration`. Nothing changes for users: with `DB_BACKEND`
unset (or `supabase`) the app, the login and the Workers run exactly as before.

## The switch

| Where | How it is set | Read by |
|---|---|---|
| Next.js app (server, middleware, browser) | build-time `DB_BACKEND`. `next.config.ts` inlines it, so all three always agree | `lib/db/backend.ts` `getDbBackend()` / `isD1Backend()` |
| Workers (executor, schedulers) | wrangler var `DB_BACKEND` in the Worker's environment | `lib/db/worker.ts` `workerServiceDb()`, and `getDbBackend()` through `process.env` in the executor |

Unset means `supabase`. Any other value fails the build or the Worker, instead of silently
picking a backend.

## Phase 4: login on Better Auth

### What was built

| File | What |
|---|---|
| `lib/auth/better-auth-config.ts` | the settings (no Next.js imports; the schema generator and tests use the same file). Magic link valid 1 h (same as Supabase), Google, UUID user ids, 60-day sessions renewed daily, a signed session cookie cached 5 min, Google linked to the same-email account, `signupProvider` (Supabase's `app_metadata.provider`), and the `cv_signed_in` hint cookie |
| `lib/auth/better-auth.ts` | the app's instance: D1 binding, secrets, email sender, profile on sign-up, `nextCookies()` |
| `lib/auth/d1-profile.ts` | the profile row for a new user (what the Postgres `on_auth_user_created` trigger did) |
| `lib/auth/magic-link-email.ts` | the sign-in email through the Cloudflare Email Service `EMAIL` binding. Without the binding it prints the link to the console in development, and fails in production |
| `app/api/auth/[...all]/route.ts` | Better Auth's endpoints. **404 unless `DB_BACKEND=d1`** |
| `lib/auth/user.ts` | `AuthUser`: one user shape for both backends (id, email, emailVerified, provider, createdAt, name, avatarUrl) |
| `lib/auth/session.ts` | **the one server entry point**: `getRequestAuth()` → `{ supabase, user }` (the user's database client + `AuthUser`), `getUser()`, `getRequestDb()`, `getRequestUserId()` |
| `lib/auth/browser.ts` (+ `browser-better-auth.ts`) | the one browser entry point: `getVerifiedUser`, `watchAuth`, `signInWithGoogle`, `sendMagicLink`, `signOut`, `hasSessionHint`, `preloadAuthClient`. The Supabase branch is the code that was in the components, moved here unchanged |
| `db/migrations/0003_auth.sql` | **generated** by `scripts/cf-migration/generate-auth-schema.mjs` from the settings above (Better Auth's own SQL). `npm run test:cf-migration` fails if it's out of date |
| `lib/db/d1/clients.ts`, `lib/db/d1/binding.ts` | D1 service / user / signed-out clients, and where the D1 binding comes from (OpenNext's Cloudflare context, or a Worker's env) |

### Call sites moved

- **45 server call sites** (pages, server actions, API routes) now call `getRequestAuth()`
  instead of `createClient()` + `supabase.auth.getUser()`. With Supabase it makes the same two
  calls as before. `user.email_confirmed_at` → `user.emailVerified`; the metadata reads
  (avatar, name, provider, member-since) → `AuthUser` fields with the same fallbacks.
- `listMyVideoHistory` (polled every few seconds) keeps its local token check
  (`getRequestUserId()`: Supabase `getClaims`). `recomputePost` keeps the client-only call
  (`getRequestDb()`).
- **Middleware**: on D1 it reads the Better Auth session (the signed cookie, else D1) and passes a
  refreshed cookie on to the response. `/api/auth/*` is public only on D1. The routing rules
  (redirects, 401s, the verify page) are shared.
- **`/auth/callback`**: on D1, Better Auth has already signed the user in. The route then runs the
  same after-sign-in steps as before: profile sync, verify redirect, `user_signed_up` event and
  affiliate attribution. The Supabase code exchange is unchanged.
- **Browser**: `LoginPopup`, `LoginButton`, `ModeGenerateButton`, `AccountMenu`,
  `PostHogIdentity`, `use-signed-in` and `/auth/verify` call `lib/auth/browser.ts`. Only one auth
  client is ever bundled for download (the build inlines `DB_BACKEND`), and it still loads on first
  use.
- Billing checkout helpers accept `email: string | null` (they already treated a missing email as
  "no email").

### How a sign-in works on D1

1. The popup calls `sendMagicLink(email, next)` → `POST /api/auth/sign-in/magic-link`. Better Auth
   stores a one-time token (1 h) and the `EMAIL` binding sends the link. The
   `callbackURL` / `errorCallbackURL` must be on this site (Better Auth checks).
2. The link → `/api/auth/magic-link/verify` → creates the user if new (UUID id,
   `signupProvider: "email"`, profile row), marks the email verified, sets the httpOnly session
   cookie, the 5-minute signed copy and `cv_signed_in=1` → redirects to `/auth/callback?next=…`.
3. Google: `/api/auth/sign-in/social` → Google → `/api/auth/callback/google` → the same.
4. A bad, used or expired link → `/?error=INVALID_TOKEN` (Supabase also sent errors to `/?error=`).

### Differences to know

- **Session revocation takes up to 5 minutes** to reach a browser that holds the signed session
  cookie (the cost of skipping D1 on most requests). Supabase's local token check (`getClaims` in
  the middleware and the history poll) allowed up to an hour. Sign-out in the same browser is
  immediate.
- **`cv_signed_in`** is readable by the page (the session cookie is httpOnly). It only lets public
  pages skip loading the auth client for signed-out visitors, and grants nothing.
- **Signed-out database client**: on D1 it is refused every table and function (401, `42501`).
  Supabase's anon role got empty reads. No caller queries before checking the user.
- **Unverified email users**: Supabase users who never confirmed their email are imported with
  `emailVerified = 0`. They still go to `/auth/verify`, and opening any new link verifies them.
- **Rate limits**: Better Auth's built-in limits (magic link: 5 per minute) use memory per
  Worker isolate. That's weaker than a shared store; acceptable for now, revisit in Phase 7.

## Phase 5: the Workers on D1

| Worker | Change |
|---|---|
| `credit-scheduler` | `workerServiceDb(env, () => <the same Supabase client as before>)`. On Supabase, the missing-secrets check runs as before |
| `social-scheduler` | the same, in its `supabase(env)` helper |
| `video-executor` | `setCloudflareEnv(env)` when the Worker has a `DB` binding. Its shared lib code calls `createAdminClient()`, which returns the D1 service client when `DB_BACKEND=d1` |
| app (Next.js, incl. Inngest functions) | `createAdminClient()` → D1 service client when `DB_BACKEND=d1`, using the OpenNext Cloudflare context |
| `video-workflow` | no database access: unchanged |

**wrangler configs**: each of the four configs (`wrangler.jsonc` and the three Workers) gets an
environment **`d1-dev`** with `DB_BACKEND=d1` and a `DB` binding to `creatvid-db-dev`
(`migrations_dir: db/migrations`). The social scheduler's `d1-dev` uses its own queues
(`creatvid-social-posts-dev`, `-dev-dlq`). The top-level (production) configs are unchanged and
have **no D1 binding**. `database_id` is `REPLACE_WITH_CREATVID_DB_DEV_ID` until the owner creates
the database.

`next dev` with `DB_BACKEND=d1` loads the `d1-dev` bindings through wrangler's local proxy
(`initOpenNextCloudflareForDev` in `next.config.ts`). The D1 is a local file unless the binding is
given `"remote": true`.

## Tests (`npm run test:cf-migration`, all offline)

New:

- **`d1-auth.test.mjs` (12)**: Better Auth with the app's settings on a local D1 with all three
  migrations. Sign-up by magic link (UUID id, verified, `signupProvider`, profile, 60-day httpOnly
  cookie, hint cookie). Links expire in 1 h and work once; bad links → `/?error=`; another site as
  callback → refused. An imported Supabase user keeps their id and gets verified without a second
  user. The user's database access is limited to their own rows, and signed-out access is refused.
  Hint cookie set and cleared; sign-out deletes the session; deleting a user cascades. Google
  provider and linking settings; Secure cookies on https; the same person maps to the same
  `AuthUser` from either backend; the email (sender, text + html, escaped link, dev/prod fallback);
  foreign keys from app tables to the real `user` table.
- **`d1-workers.test.mjs` (6)**: the real Worker code, bundled like wrangler does, on a local
  D1. The credit scheduler fails a stalled video and refunds it. The social scheduler claims and
  queues a due post. `createAdminClient()` answers from D1. The switch's rules. Every `d1-dev`
  environment (app + 3 Workers) resolves to a D1 binding with `DB_BACKEND=d1`, and production has
  neither. The local proxy is started with `envFiles: []`, so it never reads `.env` files.
- **Mutation check**: 10 deliberate breaks, each caught: hint cookie httpOnly, provider lost,
  non-UUID ids, 5-minute links, no profile on sign-up, signed-out access allowed, unescaped email
  link, hint not cleared on sign-out, Worker ignoring `DB_BACKEND`, provider mapping.

## Checked in the real app (local, 2026-12-20)

- **Builds**: `next build` passes with `DB_BACKEND` unset and with `DB_BACKEND=d1`. All 109 routes
  render the same way (static/dynamic) in both. The Supabase build contains no Better Auth
  browser code. The D1 build found one bug, now fixed: `getRequestAuth` looked up the D1 binding
  before reading the request headers, so Next tried to prerender `/dashboard/account` at build
  time.
- **`next dev` with `DB_BACKEND=d1`** on a local D1 (`scripts/cf-migration/apply-local-d1.mjs`
  applied the migrations), checked over HTTP: signed out, `/dashboard` redirects to
  `/?redirect=…` and the API returns 401. The magic link was printed to the console; opening it
  went to `/auth/callback`, then `/dashboard`. Dashboard, account, billing, schedule, faceless
  create and affiliate pages all returned 200 and showed the user; `/api/billing/credits`
  answered from D1. Sign-out → redirected again, and the used link → `/?error=INVALID_TOKEN`.
  Analytics were pointed at a dead local address, so no events left the machine. The local test
  database was deleted afterwards.
- **Existing app tests**: 50 of 58 files pass. The same 8 fail on `main`, with the same failing
  cases (UI text, billing lifecycle/provider-flow/ui, pipeline-v2).

## Running it locally (DB_BACKEND=d1)

1. `node scripts/cf-migration/apply-local-d1.mjs` creates or updates the local d1-dev database. It
   is local only: it refuses a binding marked remote. It keeps the same bookkeeping as
   `wrangler d1 migrations apply --local`.
2. `DB_BACKEND=d1 BETTER_AUTH_SECRET=<random> npm run dev`. The magic link appears in the server
   console.

## What the owner does before dev testing (Phase 6/7, not now)

All values go in `.env.local` for `next dev`, and as Worker secrets for deployed `d1-dev` Workers:

- `BETTER_AUTH_SECRET`: 32+ random characters (for example `openssl rand -base64 32`).
- `BETTER_AUTH_URL`: the site URL (defaults to `NEXT_PUBLIC_APP_URL`).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: a Google OAuth client with redirect URI
  `<site>/api/auth/callback/google`. Without them, Google sign-in is off and magic links still work.
- `AUTH_EMAIL_FROM`: optional, default `no-reply@creatvid.com`. Sending needs the domain onboarded to
  Email Sending and a `send_email` binding named `EMAIL` (Phase 9). Without it, local dev prints the
  link to the console.
- Create `creatvid-db-dev` (US), put its id in the four `d1-dev` blocks, and apply
  `db/migrations` to it. Phase 6 copies dev Supabase into it.

# Dev test + prod rehearsal runbook (Phases 7 and 8)

Everything up to here is built and tested offline (Phases 0–6). These steps need your keys or your
Cloudflare/Google accounts, so you run them. Production is not touched: the prod export in Phase 8
is read-only, and nothing is deployed to the production Worker. The cutover itself (Phase 9–10)
comes later, with its own runbook.

Files that hold user data (`tmp/cf-migration/*.json`, `*.sql`) stay in gitignored `tmp/`. Delete
them when a phase is done.

## Phase 7, stage A: the whole app locally on D1, with your dev data

No Cloudflare account changes. Takes about 15 minutes before testing starts.

**1. One-time settings.** Add these to `.env.local`; the Supabase build ignores them:

| Name | Value |
|---|---|
| `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32` (a new secret, only for Better Auth) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from Google Cloud Console → APIs & Services → Credentials: the same OAuth client Supabase uses today, or a new one |
| `SUPABASE_BRIDGE_UNTIL` | a date about 30 days ahead, e.g. `2027-01-20T00:00:00Z` (turns the session bridge on) |

On that Google OAuth client, add the redirect URI `http://localhost:3000/api/auth/callback/google`.
Keep the Supabase one: today's app still needs it.

Don't put `DB_BACKEND=d1` itself in `.env.local`: pass it on the command line as below. Next.js
reads `.env.local` in every local build, so with it there, every local `npm run build` is a D1 build.
(`npm run deploy:local` now pins `DB_BACKEND=supabase` for this reason.)

**2. Copy dev Supabase into a local D1.** The export is read-only; the rest is offline:

```bash
node --env-file=.env.local scripts/cf-migration/export-supabase.mjs --out tmp/cf-migration/dev-export.json
node scripts/cf-migration/apply-local-d1.mjs
node scripts/cf-migration/import-d1.mjs --export tmp/cf-migration/dev-export.json --apply-local
node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/dev-export.json --local
```

The last line must end with `VERIFY OK: D1 matches the export 1:1.` To start again from scratch,
add `--reset` to the import line.

**3. Test the bridge first.** Sign in with today's app (`npm run dev`, Supabase) on
localhost:3000. Stop it, then start the D1 build on the same port:

```bash
DB_BACKEND=d1 npm run dev
```

Open `http://localhost:3000/dashboard`. You should still be signed in, as the same account with
the same credits and videos: the bridge moved your session over. Sign-in links appear in the
terminal (no email is sent locally).

**4. Test the rest** with the same command. Run the helpers you use today (Inngest dev server,
etc.). For any Worker run with wrangler, add `--env d1-dev`. It then uses the same local D1.

## Phase 7 checklist

Tick each item on the D1 build. A "same as today" result means: compare with the Supabase build.

| # | Area | Do | Expect |
|---|---|---|---|
| 1 | Bridge | step 3 above | still signed in, same account; second visit doesn't redirect again |
| 2 | Magic link | sign out, sign in with email | link in the terminal, lands on dashboard, same account |
| 3 | Google | sign in with Google (an account that used Google before) | same account (same videos/credits), no duplicate |
| 4 | Email + Google | a user who has used both | both reach the one account |
| 5 | New signup | a new email | profile created, welcome flow and analytics as today, 0 credits until paid |
| 6 | Unverified user | a dev user who never confirmed | magic link works and marks them verified |
| 7 | Dodo checkout | subscribe (test card) | credits granted, plan shown |
| 8 | Upgrade, top-up | upgrade plan; buy a top-up | credits as today |
| 9 | Webhooks | renewal and refund (Dodo test events) | balances follow, no double grant |
| 10 | Videos | one per mode; force one failure | completes; failure refunds credits |
| 11 | Scheduling | schedule a post on each connected platform | posts go out (social scheduler with `--env d1-dev`) |
| 12 | Credit scheduler | `npm run credits-scheduler:dev -- --env d1-dev` | stalled videos refunded, periods roll over |
| 13 | Affiliate | visit with a referral link, sign up | attribution saved |
| 14 | Free tools | hit a tool past its limit | rate limit as today |
| 15 | Account deletion (by request, as today) | delete a test user by hand: `npx wrangler d1 execute creatvid-db-dev --local --env d1-dev --command "DELETE FROM \"user\" WHERE id = '<id>'"` | all their rows go with it (foreign keys cascade); their browser is signed out within 5 minutes |
| 16 | Sign-out | sign out | signed out at once in that browser, `/dashboard` redirects |
| 17 | Speed | the pages you use most | as fast as today or faster |

Tell me anything that fails, with the steps. Fixes stay on the branch, and the tests get the case
added.

## Phase 7, stage B: deployed staging on Cloudflare

Moved to its own guide, with videos and Dodo test payments added:
**`docs/cf-migration/staging-runbook.md`**.

## Phase 8: prod rehearsal (read-only, local)

Shows that the real prod data copies 1:1 and how long each step takes. Nothing is written to
Supabase or Cloudflare. The copy is loaded into a throwaway in-memory database that disappears
when the command ends.

```bash
node --env-file=.env.prod scripts/cf-migration/export-supabase.mjs --out tmp/cf-migration/prod-export.json
node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/prod-export.json --rehearse
rm tmp/cf-migration/prod-export.json
```

Send me the output of the second command. It has row counts, the credits/subscriptions/videos
summary and timings: no names or emails. Expected: `VERIFY OK` and a copy of well under a minute.
Phase 0 measured prod at 19 MB, and a synthetic copy of that size took about 20 s.

If it reports differences, the line says which table, which row key and which column. Nothing to
fix by hand: send it to me.

## After Phases 7 and 8

**Phase 9, your setup for the cutover:**
- create `creatvid-db-prod`;
- email sending on the prod domain;
- the prod Google redirect URI;
- prod secrets;
- the Cloudflare build variable `DB_BACKEND`.

**Phase 10, the cutover**, in a short maintenance window:
1. stop new jobs;
2. export → import → verify;
3. switch the build variable and deploy;
4. bridge on for 30 days;
5. Supabase stays up, read-only, for rollback.

I'll write that runbook once Phases 7 and 8 are green.

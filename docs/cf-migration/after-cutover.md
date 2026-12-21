# After the cutover: running CreatVid on Cloudflare D1

Production moved from Supabase to **Cloudflare D1 + Better Auth on 2026-12-21**. This page covers
day-to-day work from now on. History and rollback: `cutover-runbook.md`.

## What runs where

| Piece | Production | Database |
|---|---|---|
| App (creatvid.com) | Worker `creatvid`, built by Cloudflare from `main` with `DB_BACKEND=d1` | D1 `creatvid-db-prod` |
| Video executor | Worker `creatvid-video-executor` | D1 `creatvid-db-prod` |
| Video workflow | Worker `creatvid-video-workflow` | none (calls the executor) |
| Social scheduler | Worker `creatvid-social-scheduler` | D1 `creatvid-db-prod` |
| Credit scheduler | Worker `creatvid-credit-scheduler` | D1 `creatvid-db-prod` |
| Sign-in emails | Cloudflare Email Service, from no-reply@creatvid.com | |
| Supabase prod | **only** for the session bridge until `SUPABASE_BRIDGE_UNTIL` | old data, no longer updated |

## Deploying

**App:** merge a PR into `main`. Cloudflare builds it with the build variable `DB_BACKEND=d1` and
deploys with `--env production-d1`. Keep both of those build settings: removing them would deploy a
Supabase build.

**Workers:** the npm scripts deploy the D1 setup (`--env production-d1`):
```bash
npm run video-executor:deploy
npm run social-scheduler:deploy
npm run credits-scheduler:deploy
npm run video-workflow:deploy      # unchanged: this Worker has no database
```
Never deploy these three Workers with plain `wrangler deploy --config …` and no `--env`: that
deploys the old Supabase setup.

**Secrets:** unchanged (`npm run video-executor:secrets:prod` etc.). Secrets belong to the Worker
name, which is the same in both setups.

**From your laptop (emergency only):** `npm run deploy:local` builds and deploys the app on D1. It
bundles `.env.local` and `.env` into the app as fallback settings (OpenNext behaviour), so move
those two files out of the folder first, and put them back after.

## Checking that everything works

**Health check (read-only).** Run it daily in the first weeks, and whenever something seems off:
```bash
npm run prod:health
```
- **Site:** the home page loads, sign-in answers (proves the D1 build is live), maintenance is off.
- **Database:**
  - sign-ups and sign-ins in 24h;
  - videos started/completed/failed, and any **stuck running over 3 hours**;
  - Dodo webhooks and credit changes in 24h, active subscriptions;
  - scheduled posts published/failed, **overdue** or **stuck publishing**.
- It ends with `OK`, `OK with N warning(s)` or `FAIL`. Each warning says which log to open.
- It prints counts and times only, never user data.
- For staging: `npm run prod:health -- --staging https://creatvid-d1-dev.<sub>.workers.dev`

**Live logs:** `--status error` shows only failed requests; leave it out to see everything.
```bash
npx wrangler tail creatvid --format pretty --status error                    # app
npx wrangler tail creatvid-video-executor --format pretty --status error     # video steps
npx wrangler tail creatvid-video-workflow --format pretty --status error     # video order
npx wrangler tail creatvid-social-scheduler --format pretty                   # posts
npx wrangler tail creatvid-credit-scheduler --format pretty                  # credits, every 15 min
```

**Payments:** Dodo **live** → Developer → Webhooks → the production endpoint. Deliveries should
show success. Replay any failed ones: the app ignores duplicates safely.

**Cloudflare dashboard:** Workers & Pages → each Worker → **Metrics** shows errors and request
counts over time.

## Looking at the data

- **In the browser:** dash.cloudflare.com → Storage & databases → D1 SQL database →
  `creatvid-db-prod`.
  - **Explore data / Tables** shows rows like a spreadsheet.
  - **Console** runs SQL.
  - Changes made there are live and can't be undone. Use it for looking.
- **From the terminal (read-only example):**
  ```bash
  npx wrangler d1 execute creatvid-db-prod --remote --env production-d1 --command "SELECT status, COUNT(*) AS n FROM video_generations GROUP BY status"
  ```
- Users and logins are the `user`, `account` and `session` tables. In Supabase these were the
  hidden `auth` schema.

**Backups:**
- D1 keeps point-in-time history (**Time Travel**): `npx wrangler d1 time-travel info creatvid-db-prod --env production-d1`.
- To keep your own copy:
  `npx wrangler d1 export creatvid-db-prod --remote --env production-d1 --output creatvid-backup.sql`.
  Store it privately, never in the repo.

## Changing the database (important)

**Don't add Supabase migrations any more: they no longer reach production.**
- The D1 tables come from `db/migrations/`.
- `0001_app_tables.sql` is already applied to production, so regenerating it changes nothing there.
- Until a D1-first migration routine exists (on the Part D list below), **ask Claude before any
  schema change**. The change will be a new file `db/migrations/0004_….sql`.
- Apply it to production **before** merging the code that needs it:
  `npx wrangler d1 migrations apply creatvid-db-prod --remote --env production-d1`

## Local development and staging

- **Local:** `DB_BACKEND=d1 npm run dev` uses a local D1 file, matching production. Plain
  `npm run dev` still uses Supabase dev until Part D. To refill the local database, see
  `dev-test-runbook.md` step 2.
- **Staging:** `creatvid-d1-dev.<sub>.workers.dev` on `creatvid-db-dev` (see `staging-runbook.md`).
  Kept for trying risky changes before production.

## Scripts that still read Supabase

`npm run video:error-report` and `scripts/narration-rate-report.mjs` read the Supabase prod
database, so they only show data up to the cutover. Use `npm run prod:health`, the logs and the D1
console until they are moved over (Part D).

## The next 30 days, then Part D

**Until the bridge date** (the `SUPABASE_BRIDGE_UNTIL` value, about 2027-01-21):
- Keep the Supabase prod project **running**: the bridge uses it to sign people in once each.
- Run `npm run prod:health` daily for the first week, then weekly.

**Part D, after that date. Claude (code):**
- remove the Supabase code paths, the bridge and the `@supabase/*` packages;
- make D1 the default, so plain `npm run dev` and `wrangler` need no `--env` or `DB_BACKEND`;
- set up D1-first migrations;
- move the two report scripts to D1.

**Part D. You (accounts):**
1. Delete `SUPABASE_BRIDGE_UNTIL` from the app.
2. Delete the old Supabase secrets from the Workers.
3. Take a final Supabase backup.
4. Pause or delete the Supabase projects (prod, then dev).
5. Optionally, remove the Supabase redirect from the Google OAuth client.

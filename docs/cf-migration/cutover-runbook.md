# Cutover runbook: production from Supabase to Cloudflare D1 + Better Auth (Phases 9–10)

> **Done 2026-12-21.** Production runs on D1. For day-to-day deploys, checks and the 30-day plan, see
> **`docs/cf-migration/after-cutover.md`**. This page stays as the record, and for Part C/D.

**Before this:** staging passes (`docs/cf-migration/staging-runbook.md`). Steps A3 and A4 (email)
are the same as staging step 3: skip them if done there.

**Shape of the plan:**
1. Merge the code first, with the switch off. Production keeps running on Supabase, exactly as
   today (tested), for a day or two.
2. On cutover day, in a short window:
   - pause writes;
   - copy the data;
   - deploy the same code with `--env production-d1`;
   - test as yourself;
   - open.
3. Rolling back means deploying without that env.

Every command below is yours to run: they need your Cloudflare login or `.env.prod`. Values in
`<…>` are yours to fill in.

## Part A: preparation (any day before)

| # | Step | Command / where | Done when |
|---|---|---|---|
| A1 | Create the prod database (US) | `npx wrangler d1 create creatvid-db-prod --location wnam` (or `enam`) | if wrangler asks to add it to the config, answer **No** (it would add it to the Supabase production config). Send me the id; I replace `REPLACE_WITH_CREATVID_DB_PROD_ID` in the four configs |
| A2 | Create its tables (empty) | `npx wrangler d1 migrations apply creatvid-db-prod --remote --env production-d1` | 3 migrations applied |
| A3 | Email sending | `npx wrangler email sending enable creatvid.com`, then add the DNS records it shows (`npx wrangler email sending dns get creatvid.com`). Add a DMARC record if the domain has none | records show as verified |
| A4 | **Email test (staging)** | `node scripts/cf-migration/send-test-email.mjs --to <your address>` | arrives in the inbox (not spam), from "CreatVid <no-reply@creatvid.com>", button works, "Show original" says SPF, DKIM and DMARC pass |
| A5 | Google redirect | Google Cloud Console → the OAuth client → add `https://creatvid.com/api/auth/callback/google` (plus the `www` version if the site is served on `www`). Keep the Supabase one | saved |
| A6 | App secrets | `npx wrangler secret put <NAME>` for each of: `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MAINTENANCE_BYPASS_TOKEN` (`openssl rand -hex 24`; keep it handy) | set; the Supabase build ignores them |
| A6b | Local env check | remove `DB_BACKEND` from `.env.local` / `.env` once staging is done. Plain local builds follow those files | removed |
| A7 | Check the site URL | `NEXT_PUBLIC_APP_URL` in `.env.prod` and in the Cloudflare build variables is the address people use (`https://creatvid.com` or the `www` one). Sign-in links and cookies are built from it | confirmed |
| A8 | Merge the code (switch off) | commit + PR `cf-migration` → `main`. The git build deploys the app on Supabase. Then deploy the Workers from `main`: `npm run social-scheduler:deploy`, `npm run credits-scheduler:deploy`, `npm run video-executor:deploy` | live; the Workers need this code for the maintenance pause |
| A9 | Watch 1–2 days | sign-ins, payments, videos, scheduled posts, error logs | nothing new |
| A10 | (Optional) try the switch | at a quiet time: `echo 1 \| npx wrangler secret put MAINTENANCE_MODE`. Check `/dashboard` shows "Back in a few minutes", the landing page works, and `/?maintenance_bypass=<token>` lets you in. Then `npx wrangler secret delete MAINTENANCE_MODE` | works |

**Pick the window:** late night US time, 60 minutes booked. The copy itself takes about a minute
(rehearsal: 7.7 s export, 18 s import). Most of the window is letting running videos finish.

## Part B: cutover day

Have ready: this page; a terminal in the repo on `main`, up to date; the bypass token; and the
Cloudflare dashboard (Workers → creatvid → Settings → Build) open.

| Time | # | Step | Command | Check |
|---|---|---|---|---|
| T−30 | B1 | Pause the app (writes, sign-in, dashboard) | `echo 1 \| npx wrangler secret put MAINTENANCE_MODE` | `/dashboard` shows the maintenance page; landing page works |
| | B2 | Pause new social posts | `echo 1 \| npx wrangler secret put MAINTENANCE_MODE --config wrangler.social-scheduler.jsonc` | logs show `social_scheduler_paused_for_maintenance` |
| | B3 | Let running work finish | `node --env-file=.env.prod scripts/cf-migration/export-supabase.mjs --check-idle`, repeated every few minutes | says `IDLE`. If one video is still `running` after 30 minutes it is stuck: go on (step B5 without `--require-idle`). It is copied as running, and D1's credit scheduler fails and refunds it at its 2-hour mark |
| T0 | B4 | Pause the credit scheduler | `echo 1 \| npx wrangler secret put MAINTENANCE_MODE --config wrangler.credit-scheduler.jsonc --env production` | logs show `credit_scheduler_paused_for_maintenance` |
| | B5 | Export (read-only) | `node --env-file=.env.prod scripts/cf-migration/export-supabase.mjs --require-idle --out tmp/cf-migration/cutover-export.json` | prints `sign-in methods: email …, google …` (Phase 0: about 455 Google) |
| | B6 | Build the import | `node scripts/cf-migration/import-d1.mjs --export tmp/cf-migration/cutover-export.json --out tmp/cf-migration/cutover-import.sql` | statement count |
| | B7 | Load into prod D1 | `npx wrangler d1 execute creatvid-db-prod --remote --env production-d1 --file tmp/cf-migration/cutover-import.sql` | no error |
| | B8 | Verify | `npx wrangler d1 export creatvid-db-prod --remote --env production-d1 --output tmp/cf-migration/cutover-d1.sql`, then `node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/cutover-export.json --dump tmp/cf-migration/cutover-d1.sql` | **`VERIFY OK`**, `googleLinks` the same on both sides. If not: stop and roll back (part C). Nothing has switched yet |
| | B9 | Bridge window | `npx wrangler secret put SUPABASE_BRIDGE_UNTIL` → cutover date + 30 days, e.g. `2027-02-20T00:00:00Z` | set |
| | B10 | Workers onto D1 | `node scripts/video-executor.mjs deploy --env production-d1`, `npx wrangler deploy --config wrangler.social-scheduler.jsonc --env production-d1`, `npx wrangler deploy --config wrangler.credit-scheduler.jsonc --env production-d1` | three deploys OK (the schedulers stay paused: the secret belongs to the Worker) |
| | B11 | Dashboard build settings | Cloudflare → creatvid → Settings → Build: add build variable `DB_BACKEND` = `d1`; deploy command → `npx opennextjs-cloudflare deploy --env production-d1` | saved |
| | B12 | App onto D1 (git build) | `main` only accepts pull requests: `git checkout -b switch-to-d1 && git commit --allow-empty -m "Switch production to Cloudflare D1" && git push -u origin switch-to-d1`, open and merge that PR, then wait for the build in Cloudflare → creatvid → Deployments | build + deploy succeed (a few minutes). Use the git build, not a build on your laptop: that bundles `.env.local`/`.env` into the app as fallback settings (an OpenNext behaviour). Only if the git build is broken: move `.env.local` and `.env` out of the folder, run `npm run deploy:local` (D1 since the cutover), then put them back |
| | B13 | Test as yourself | open `https://creatvid.com/?maintenance_bypass=<token>` | see the checks below |
| | B14 | Open | `npx wrangler secret delete MAINTENANCE_MODE`, then the same with `--config wrangler.social-scheduler.jsonc`, then with `--config wrangler.credit-scheduler.jsonc --env production` | dashboard opens for everyone |
| T+15 | B15 | Clean up | `rm tmp/cf-migration/cutover-*` (keep `cutover-export.json` somewhere private for 30 days if you want a record) | gone from the repo folder |

**Checks in B13**, with the bypass cookie:
1. `https://creatvid.com/api/auth/get-session` answers `null` or your session (status 200). A 404
   means the app was built without `DB_BACKEND=d1`: check B11, then redo B12.
2. If you were signed in before: still signed in (the bridge), same account, same credits and
   videos.
3. Sign out, sign in with the email link: the email arrives from no-reply@creatvid.com, and you land
   on your account.
4. Sign out, sign in with Google: the same account.
5. Billing page shows your plan. Projects show your videos. Scheduled posts are listed.
6. Make one cheap video: it completes, and credits go down by the right amount.

## After opening (first hours)

- **Dodo:** webhooks that got "try again later" during the window are redelivered by Dodo. In the
  Dodo dashboard → Webhooks, check that none are failed or exhausted. Replay any that are.
- **Watch:** Cloudflare logs for the app and the Workers (errors), sign-ups, payments, videos,
  posts going out.
- **Supabase:** leave the project running for 30 days. The bridge asks it about old sessions;
  nothing else uses it. If it pauses (free plan), nothing breaks: people just sign in again.

## Part C: rollback

Use it only if something is badly wrong in the **first couple of hours**. After the switch,
everything new is written to D1 only: sign-ups, payments, videos, posts. Rolling back puts the
site back on Supabase *as it was at the export*. Payments can be recovered by replaying their Dodo
webhooks. New accounts and videos made in between would be lost from the app (the users would
sign up again).

1. Pause: `echo 1 | npx wrangler secret put MAINTENANCE_MODE` (app). Do the same for the two
   schedulers, as in B2 and B4.
2. Workers back to Supabase. Since the cutover, the `npm run …:deploy` scripts deploy the **D1**
   setup, so use these explicit commands (no `--env production-d1`):
   - `node scripts/video-executor.mjs deploy`
   - `npx wrangler deploy --config wrangler.social-scheduler.jsonc`
   - `node scripts/wrangler-safe.mjs deploy --config wrangler.credit-scheduler.jsonc --env production`
3. App back: in the dashboard build settings, remove `DB_BACKEND` and restore the deploy command
   `npx opennextjs-cloudflare deploy`. Then trigger a build of `main`. `main` only accepts pull
   requests, so: `git checkout -b rollback-supabase && git commit --allow-empty -m "Roll back to
   Supabase" && git push -u origin rollback-supabase`, then open and merge that PR (or use **Retry
   build** on the latest build in Cloudflare → creatvid → Deployments, if it is there).
4. Dodo: replay the webhooks received since the switch (the Dodo dashboard lists them by time).
5. Open: delete `MAINTENANCE_MODE` on the app and both schedulers, as in B14.

Keep the D1 database. It holds what happened after the switch, and we can look at it before
trying again.

## Part D: 30 days later (I do the code, you the accounts)

- Remove the bridge setting `SUPABASE_BRIDGE_UNTIL` (the bridge turns off).
- Code: remove the Supabase backend paths, the bridge, and `@supabase/*` packages. Make D1 the
  only backend, and the top-level configs the D1 ones.
- Accounts: delete the Supabase secrets from the Workers, then pause/delete the Supabase project.
  Keep a final backup first.

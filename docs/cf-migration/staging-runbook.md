# Staging runbook: the whole app on Cloudflare D1, before production

A deployed copy of CreatVid on the **dev data**, at a workers.dev address. It runs the same code
the cutover will deploy. What it tests that local testing couldn't:
- real sign-in emails and Google sign-in over HTTPS;
- **videos** through the real Cloudflare workflow and executor, writing to D1;
- **Dodo test payments**, with webhooks landing on D1;
- the credit scheduler and the maintenance switch, deployed.

Production is not touched:
- every staging Worker has its own name (`…-d1-dev`), no routes and the dev database;
- Dodo is forced to test mode;
- `tests/cf-migration/prod-config.test.mjs` checks all of this.

Videos cost what they cost on dev (real providers), so make short, cheap ones.

**If any step fails:** paste here the step number, what you saw, and the error lines from the
terminal or from the log tail (step 10). Never paste the contents of `tmp/cf-migration/staging/*.json`
or your env files. **If everything passes:** give the thumbs up, and we go to the cutover runbook
(`docs/cf-migration/cutover-runbook.md`).

The Workers involved:

| Worker | What it does |
|---|---|
| `creatvid-d1-dev` | the app (pages, sign-in, billing, Dodo webhook) |
| `creatvid-video-workflow-d1-dev` | runs each video's steps in order |
| `creatvid-video-executor-d1-dev` | does each step (script, voice, images, render) |
| `creatvid-credit-scheduler-d1-dev` | monthly credits, stalled-video refunds, every 15 min |
| `creatvid-social-scheduler-d1-dev` | scheduled posts (optional here) |

`<sub>` below is your workers.dev subdomain (Cloudflare → Workers & Pages → the right-hand side,
or printed by the first deploy in step 5).

## 1. Database (one time)

1. ✅ Done 2026-12-21: `creatvid-db-dev` created, and its id is in the configs. (If wrangler ever asks
   to add a database to the config, answer **No**: it adds it to *production*.)
2. `npx wrangler d1 migrations apply creatvid-db-dev --remote --env d1-dev`

## 2. Copy dev Supabase into it

Do a fresh export: it includes the Google sign-in fix.

```bash
rm -f tmp/cf-migration/dev-export.json
node --env-file=.env.local scripts/cf-migration/export-supabase.mjs --out tmp/cf-migration/dev-export.json
node scripts/cf-migration/import-d1.mjs --export tmp/cf-migration/dev-export.json --out tmp/cf-migration/dev-import.sql
npx wrangler d1 execute creatvid-db-dev --remote --env d1-dev --file tmp/cf-migration/dev-import.sql
npx wrangler d1 export creatvid-db-dev --remote --env d1-dev --output tmp/cf-migration/dev-d1.sql
node scripts/cf-migration/verify-d1.mjs --export tmp/cf-migration/dev-export.json --dump tmp/cf-migration/dev-d1.sql
```

**Pass:** the export prints a Google count above 0 if anyone on dev used Google, and the last
command ends with `VERIFY OK`.

## 3. Email (this also counts for production)

1. `npx wrangler email sending enable creatvid.com`, then add the DNS records it shows
   (`npx wrangler email sending dns get creatvid.com`).
2. `node scripts/cf-migration/send-test-email.mjs --to <your address>`

**Pass:** the email arrives in the inbox (not spam), from "CreatVid <no-reply@creatvid.com>", and
Gmail's "Show original" says SPF, DKIM and DMARC pass.

## 4. Dodo test webhook and Google redirect

1. **Dodo, test mode** → Developer → Webhooks → Add endpoint:
   - URL `https://creatvid-d1-dev.<sub>.workers.dev/api/billing/webhook`;
   - the same events as your dev endpoint (list in `docs/dodo-setup.md` step 2);
   - copy its **signing secret**; step 6 asks for it.

   If your dev webhook endpoint is also live, it receives these test events too. That's harmless
   (test mode), but dev Supabase may get the same test credits.
2. **Google Cloud Console** → the OAuth client in `.env.local` → add the redirect
   `https://creatvid-d1-dev.<sub>.workers.dev/api/auth/callback/google`.

## 5. Deploy the Workers (they print their addresses)

In this order (the workflow calls the executor):

```bash
node scripts/video-executor.mjs deploy --env d1-dev
node scripts/wrangler-safe.mjs deploy --config wrangler.video-workflow.jsonc --env d1-dev
npx wrangler deploy --config wrangler.credit-scheduler.jsonc --env d1-dev
```

The workflow deploy prints `https://creatvid-video-workflow-d1-dev.<sub>.workers.dev`, which
gives you `<sub>`.

The social scheduler is optional: it needs the queues `creatvid-social-posts-dev` and
`creatvid-social-posts-dev-dlq`, and its 7 social secrets set with
`npx wrangler secret put … --config wrangler.social-scheduler.jsonc --env d1-dev`. Skip it unless
you want to test posting.

## 6. Secrets for app, workflow and executor

```bash
node scripts/cf-migration/staging-secrets.mjs --from .env.local \
  --app-url https://creatvid-d1-dev.<sub>.workers.dev \
  --workflow-url https://creatvid-video-workflow-d1-dev.<sub>.workers.dev
```

It asks for the Dodo signing secret from step 4. Then it writes three files (never printed) and
shows the three `npx wrangler secret bulk …` commands. Run them. Bulk on `creatvid-d1-dev` may ask
to create the Worker: say yes.

What it sets:
- **app:** its own URLs; videos through the staging workflow (never Inngest); Dodo **test mode
  only** (it refuses a live key); the staging webhook secret; a fresh sign-in secret; the bridge
  window.
- **executor:** the same filtered list production uses.
- **workflow:** the shared trigger secret.

Everything else the app needs (AI keys, R2, Dodo test products, Supabase dev URL for the bridge)
comes from `.env.local`, which the build in step 7 bundles into the app.

Also set a maintenance bypass token for the rehearsal in step 9:

```bash
openssl rand -hex 24          # copy it
npx wrangler secret put MAINTENANCE_BYPASS_TOKEN --env d1-dev
```

Then delete the files: `rm -r tmp/cf-migration/staging`.

## 7. Build and deploy the app

```bash
DB_BACKEND=d1 NEXT_PUBLIC_APP_URL=https://creatvid-d1-dev.<sub>.workers.dev npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy --env d1-dev
```

**Pass:** `https://creatvid-d1-dev.<sub>.workers.dev/api/auth/get-session` answers `null`
(status 200). A 404 means the build missed `DB_BACKEND=d1`.

## 8. Test checklist (on `https://creatvid-d1-dev.<sub>.workers.dev`)

Use a dev account that has a subscription and some videos. Compare with the dev app as you go.

| # | Test | Pass when |
|---|---|---|
| 1 | Sign in with the email link | real email from no-reply@creatvid.com; you land on the dashboard as that account |
| 2 | Sign out, sign in with Google | same account (same credits, same projects) |
| 3 | Data | credits, plan, projects, scheduled posts, social accounts all match dev |
| 4 | **Video** | make one short faceless video: it goes queued → running → completed, plays, and credits drop by the shown cost |
| 5 | Video on another mode (optional) | e.g. AI Clip or UGC, same checks |
| 6 | **Dodo subscribe** | with a free account: Billing → pick a plan → test card `4242 4242 4242 4242`, any future date, any CVC → back on staging. Within a few minutes the plan shows and credits are added (Dodo can take 2–10 min). Dodo test → Webhooks shows the deliveries to staging as succeeded |
| 7 | **Dodo upgrade** | upgrade that account one tier: credits increase by the difference only |
| 8 | **Dodo top-up** (if `DODO_PRODUCT_TOPUP` is set) | buy one $50 top-up: +4,000 credits |
| 9 | **Dodo cancel + resume** | Manage billing → cancel: status shows cancelled at period end. Resume: active again |
| 10 | Credit scheduler | `npx wrangler tail --config wrangler.credit-scheduler.jsonc --env d1-dev` shows a run within 15 minutes, no errors |
| 11 | Old session bridge (optional) | see below |

**Optional bridge test.** Supabase cookies belong to the dev app's address, so staging can't see
them on its own. To try it:
1. sign in on the dev app (Supabase);
2. in DevTools → Application → Cookies, copy each `sb-…-auth-token` cookie (name + value);
3. on staging, sign out, add the same cookies, open `/dashboard`.

You should land signed in as that user, and the `sb-` cookies should be gone. On the real cutover
the address is the same, so this happens by itself.

## 9. Maintenance switch rehearsal

1. `echo 1 | npx wrangler secret put MAINTENANCE_MODE --env d1-dev`
2. Check:
   - `/dashboard` shows "Back in a few minutes";
   - the landing page still works;
   - `/?maintenance_bypass=<token from step 6>` lets you into the dashboard.
3. `npx wrangler secret delete MAINTENANCE_MODE --env d1-dev`

## 10. If something fails: where the errors are

```bash
npx wrangler tail creatvid-d1-dev                                              # app
npx wrangler tail --config wrangler.video-workflow.jsonc --env d1-dev           # workflow
npx wrangler tail --config wrangler.video-executor.jsonc --env d1-dev           # executor
```

Start the tail, repeat the failing step, and paste the error lines here.

## 11. After staging

- Delete local files:
  `rm -f tmp/cf-migration/dev-export.json tmp/cf-migration/dev-import.sql tmp/cf-migration/dev-d1.sql`
  (and `tmp/cf-migration/staging` if still there).
- Dodo test mode: disable or delete the staging webhook endpoint.
- Keep the staging Workers until after the cutover, as a place to try fixes. Remove them later with
  `npx wrangler delete --config <config> --env d1-dev` for each.
- Remove `DB_BACKEND` from `.env.local` / `.env` (cutover runbook A6b).
- Thumbs up → cutover runbook Part A.

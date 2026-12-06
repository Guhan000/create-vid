# Studio environments (M1)

How CreatVid Studio's Cloudflare database (D1) is set up per environment, and why none of it touches the live app.

## Isolation from prod

| What | Live app today | Studio (M1) |
|---|---|---|
| Database | Supabase prod | D1 `creatvid-dev` (dev only) |
| Wrangler config | `wrangler.jsonc` | `wrangler.studio-dev.jsonc` (never deployed) |
| Code | `app/`, `lib/*` | `lib/db/`, `db/migrations/`, `tests/db/` (imported by nothing in the app) |

- `wrangler.jsonc` must not get a D1 binding until the prod cutover (M4 runbook). A binding there would attach the dev database to the live Worker on the next deploy.
- `lib/db` is not imported by any page, route or Worker yet, so `next build` and the live bundle don't change.
- Prod D1 (`creatvid-prod`) is created only at cutover.

## Environments

| Env | Database | How to reach it | Providers |
|---|---|---|---|
| **Test** | in-memory D1 | `npm run test:studio-db` (wrangler `getPlatformProxy`, `persist: false`) | none |
| **Local** | local D1 file in `.wrangler/state` | `npm run studio:db:migrate:local` | `PROVIDER_MODE=mock` ($0) |
| **Dev** | remote D1 `creatvid-dev` (`1f2ef982-4921-429a-b721-a40197964443`) | `npm run studio:db:migrate:dev` (owner runs it) | real, capped by `PROVIDER_MAX_USD_PER_DAY` |
| **Prod** | remote D1 `creatvid-prod` (not created) | cutover only | real |

## Commands

```bash
npm run studio:db:generate -- --name <change>   # schema change → new SQL in db/migrations (offline)
npm run test:studio-db                           # schema + owner-scoping tests (in memory)
npm run studio:db:migrate:local                  # apply migrations to the local D1 file
npm run studio:db:migrate:dev                    # apply migrations to remote creatvid-dev (owner)
```

Wrangler is a project dependency: use `npx wrangler …` (or the npm scripts), not a global `wrangler`.

## Dev publishing Worker

Scheduled posts made on the Studio app (`/schedule`) are published by `creatvid-social-scheduler-dev`. It runs the same code as the prod scheduler (`workers/social-scheduler.ts`), with a `DB` binding that makes it read and write the dev D1 instead of Supabase. Config: `wrangler.social-scheduler-studio-dev.jsonc`. It has its own queues, so it never picks up prod posts. The prod Worker (`wrangler.social-scheduler.jsonc`, no `DB` binding) keeps using Supabase.

One-time setup (owner):

```bash
npx wrangler queues create creatvid-social-posts-dev
npx wrangler queues create creatvid-social-posts-dev-dlq
# Same values as the dev app's .env.local (the key must match, or stored tokens can't be read):
npx wrangler secret put SOCIAL_TOKEN_ENCRYPTION_KEY -c wrangler.social-scheduler-studio-dev.jsonc
npx wrangler secret put YOUTUBE_CLIENT_ID -c wrangler.social-scheduler-studio-dev.jsonc
npx wrangler secret put YOUTUBE_CLIENT_SECRET -c wrangler.social-scheduler-studio-dev.jsonc
npx wrangler secret put TIKTOK_CLIENT_KEY -c wrangler.social-scheduler-studio-dev.jsonc
npx wrangler secret put TIKTOK_CLIENT_SECRET -c wrangler.social-scheduler-studio-dev.jsonc
```

Check that `VIDEO_PUBLIC_BASE_URL` in the config equals the dev app's `R2_PUBLIC_BASE_URL`, then deploy:

```bash
npx wrangler deploy -c wrangler.social-scheduler-studio-dev.jsonc
npx wrangler tail creatvid-social-scheduler-dev   # watch a post go out
```

It runs every minute. Due posts are queued, then the queue consumer uploads each channel. To stop dev publishing: `npx wrangler delete creatvid-social-scheduler-dev`. At cutover (M4) the prod scheduler gets the prod `DB` binding the same way.

## Dev engine Worker (R1a)

Studio renders run on `creatvid-studio-engine-dev` (`workers/studio-engine.ts`, config `wrangler.studio-engine-dev.jsonc`):
- one Cloudflare Workflow per episode render
- the provider gate (a Durable Object counting jobs in flight per provider)
- a small API the app calls, protected by a token:
  - `POST /episodes/plan {episodeId, userId}`: plans the episode from its Idea or Script and saves the plan (status `planned`, with the credit estimate)
  - `POST /script/check {text, targetSeconds, format?, look?, aspect?, language?, tier?}` and `POST /script/rewrite` (same body)
  - `POST /episodes/start {episodeId, userId, runId?}`
  - `GET /episodes/status?instance=…`

It uses the dev D1 and writes outputs under `studio/<user>/…` in the media bucket. Prod has no engine until cutover.

**Providers are in mock mode ($0) unless `PROVIDER_MODE` is `live`. The planner is too: with `PLANNER_MODE` not `live`, plans are built from the brief in code ($0). With `PLANNER_MODE` `live` (needs `ATLAS_API_KEY`), the Atlas model in `PLANNER_MODEL` plans: GLM 5.4 (`zai-org/glm-5.4`) by default, about $0.10 per minute of video. Gemini 4 Hydrogen returned HTTP 400 for this account on 2026-12-06 (even Atlas's own example); to switch back once Atlas enables it, deploy with `--var PLANNER_MODEL:google/gemini-4-hydrogen`.** Live spend is capped per UTC day by `PROVIDER_MAX_USD_PER_DAY` (default 10).

There's nothing to click until the planner (A3) and screens (A6) land, so deploying it can wait. When you're ready (owner):

```bash
npm run studio:db:migrate:dev        # applies 0004_engine_r1a (shots/renders/jobs rebuilt, rows kept)
# Mock outputs: any short MP4 and PNG, uploaded once
npx wrangler r2 object put creat-vid1/studio-fixtures/clip.mp4 --file <a short .mp4> --remote
npx wrangler r2 object put creat-vid1/studio-fixtures/image.png --file <a .png> --remote
# Mock audio (A4): any short mp3s; voice.mp3 stands in for every narration, sample and converted voice
npx wrangler r2 object put creat-vid1/studio-fixtures/voice.mp3 --file <a short .mp3> --remote
npx wrangler r2 object put creat-vid1/studio-fixtures/music.mp3 --file <an .mp3 of 30 s or more> --remote
npx wrangler r2 object put creat-vid1/studio-fixtures/sfx.mp3 --file <a short .mp3> --remote
# Shared token for the app → engine API (e.g. openssl rand -hex 32); the app gets the same value in A6
npx wrangler secret put ENGINE_TOKEN -c wrangler.studio-engine-dev.jsonc
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc
```

The two build variables are needed from A5 on, the same as for the video executor: the engine bundles the Remotion Lambda client. Every `wrangler deploy` of this config below takes them too.

**Assembly (A5).** With `ASSEMBLY_MODE` `mock` (the default), the "final video" is the first clip, so mock runs cost nothing. To assemble for real on Remotion Lambda (same AWS account as Classic, a separate site so Classic's is untouched):

```bash
npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev   # prints the serve URL
npx wrangler secret put REMOTION_AWS_ACCESS_KEY_ID -c wrangler.studio-engine-dev.jsonc
npx wrangler secret put REMOTION_AWS_SECRET_ACCESS_KEY -c wrangler.studio-engine-dev.jsonc
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc \
  --var ASSEMBLY_MODE:lambda --var REMOTION_AWS_REGION:<region> --var REMOTION_FUNCTION_NAME:<function> --var REMOTION_SERVE_URL:<serve url>
```

Use the region and function name Classic already renders with. Re-run `sites create` with the same site name after any change under `remotion/studio/`.

Going live on dev (real providers, real spend under the cap):

```bash
npx wrangler secret put ATLAS_API_KEY -c wrangler.studio-engine-dev.jsonc
npx wrangler secret put LOOPLING_API_KEY -c wrangler.studio-engine-dev.jsonc
npx wrangler secret put REPLICATE_API_TOKEN -c wrangler.studio-engine-dev.jsonc
npx wrangler secret put ELEVENLABS_API_KEY -c wrangler.studio-engine-dev.jsonc   # narration, voice samples, voice change, music, captions
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc --var PROVIDER_MODE:live --var PLANNER_MODE:live
# or only the planner live, with mock renders:
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc --var PLANNER_MODE:live
```

Audio follows `PROVIDER_MODE`: mock audio is the fixture mp3s, live audio is ElevenLabs. Voices are cast from the catalog snapshot already in the bucket (`assets/voice-previews/elevenlabs/catalog.json` in creat-vid1).

- **Rollback:** deploy again without `--var PROVIDER_MODE:live` (back to mock). To stop the engine entirely: `npx wrangler delete creatvid-studio-engine-dev`.
- **Check `MEDIA_PUBLIC_BASE_URL`** in the config: it must equal the dev app's `R2_PUBLIC_BASE_URL`. Providers fetch frames and references from there.

## Dev app ↔ engine (A6)

The app (`next dev` with `NEXT_PUBLIC_AUTH_BACKEND=studio`) calls the engine Worker over HTTPS. Add to the dev app's `.env.local`:

| Variable | Value |
|---|---|
| `STUDIO_ENGINE_URL` | the engine's URL, e.g. `https://creatvid-studio-engine-dev.<your-subdomain>.workers.dev` (printed by its deploy) |
| `STUDIO_ENGINE_TOKEN` | the same value you gave the engine's `ENGINE_TOKEN` secret |
| `STUDIO_LAB_EMAILS` | your email (comma-separated list); opens `/lab` and the lab panel on `/make/[id]` |

Already needed and already set for Classic: `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL` and the R2 S3 keys (uploads go to `studio/<user>/uploads/`). Without the two engine variables, Generate answers "Video making isn't switched on here yet."

Pages: Home's Create box → `/make/[id]` (plan, edit, render, result), `/lab` (owner only). Studio videos also appear in Library and Schedule.

## Schema rules

- **Source of truth:** `lib/db/schema/*.ts` (Drizzle). Migrations are generated into `db/migrations/` and never edited by hand after they've been applied to dev.
- **Every change ships together:** the schema file, the generated migration, and any `lib/db` updates go in one change. This is the same discipline as the Supabase migrations today.
- **Ids** are text UUIDs, so imported Supabase rows keep their ids (users, videos, posts).
- **Timestamps** are ISO text, except in the Better Auth tables (`user`, `session`, `account`, `verification`), which use the adapter's millisecond columns.
- **Every user-owned table has `user_id`**, even child tables (shots, versions), so scoping never needs a join.
- **Plan ids** are validated in TypeScript (`lib/billing`), not in SQL, so new plans need no migration.

## Access rules (replace Supabase RLS)

| Caller | Use | Scope |
|---|---|---|
| Pages, routes, Director tools, MCP tools | `userDb(env.DB, userId)` from `@/lib/db` | owner only: reads, updates and deletes are filtered by `user_id`, and inserts force `user_id` |
| Billing webhooks, cron, CreditLedger DO, data import | `systemDb(env.DB, "<reason>")` from `@/lib/db/system` | unscoped, so a reason is required |
| Credits | `userDb(...).credits` is read-only | balances change only in the CreditLedger DO (M3) |

ESLint blocks `drizzle-orm/d1`, `@/lib/db/client` and `@/lib/db/system` in `app/`, `components/` and `lib/studio/`.

`tests/db/access.test.mjs` proves:
- the other user can't list, read, update or delete a row;
- a forged `userId` on insert or update is ignored;
- child rows are scoped;
- deleting a user cascades to their rows only;
- the CHECK constraints work (balance ≥ 0, enums, one video per scheduled post, known platforms).

## Variables (names only)

| Variable | Where | Phase |
|---|---|---|
| `DB` (D1 binding) | Studio Worker config | M1 |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Worker secret / var | M2 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Worker secret (same Google app, new redirect URI) | M2 |
| `EMAIL` (Cloudflare Email binding), `AUTH_EMAIL_FROM` | Worker binding / var | M2 |
| `SOCIAL_TOKEN_ENCRYPTION_KEY` | Worker secret, **same value as today** (tokens are copied as ciphertext) | M3 |
| `PROVIDER_MODE` (`mock` / `live`), `PROVIDER_MAX_USD_PER_DAY` | var | R-phases |
| `ATLAS_API_KEY`, `LOOPLING_API_KEY`, `REPLICATE_API_TOKEN`, `ELEVENLABS_API_KEY` | engine Worker secret | R1a |
| `ASSEMBLY_MODE` (`mock` / `lambda`), `REMOTION_AWS_REGION`, `REMOTION_FUNCTION_NAME`, `REMOTION_SERVE_URL`, `REMOTION_FRAMES_PER_LAMBDA` | engine Worker var | R1a A5 |
| `REMOTION_AWS_ACCESS_KEY_ID`, `REMOTION_AWS_SECRET_ACCESS_KEY` | engine Worker secret | R1a A5 |
| `STUDIO_ENGINE_URL`, `STUDIO_ENGINE_TOKEN`, `STUDIO_LAB_EMAILS` | app env (`.env.local` on dev; Worker vars/secrets at cutover) | R1a A6 |

Secrets are set by the owner with `npx wrangler secret put …`. They never go in the repo.

## Deferred from M1

- **Moving shared code out of the Classic folders** (`lib/ai-film` imports `scene-images`, `scene-videos` and `stock-video`). This changes code the live app runs. It's done in the Classic-retirement change, where the move and the removal ship together and get one prod test, rather than now.

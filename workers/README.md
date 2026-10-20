# Social Scheduler Worker

Cloudflare Cron dispatches due rows from `scheduled_posts` every minute and
pushes each platform target into the `creatvid-social-posts` queue. The consumer
publishes completed MP4s to YouTube, Instagram Reels, Facebook Page Reels,
Threads, TikTok Direct Post, and X,
then updates each target and recomputes the parent post status.

Required Cloudflare secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SOCIAL_TOKEN_ENCRYPTION_KEY`
- `YOUTUBE_CLIENT_ID`
- `YOUTUBE_CLIENT_SECRET`
- `TIKTOK_CLIENT_KEY`
- `TIKTOK_CLIENT_SECRET`
- `X_CLIENT_ID`
- `X_CLIENT_SECRET`

Queue setup:

```bash
wrangler queues create creatvid-social-posts
wrangler queues create creatvid-social-posts-dlq
npx wrangler secret put SUPABASE_URL --config wrangler.social-scheduler.jsonc
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config wrangler.social-scheduler.jsonc
npx wrangler secret put SOCIAL_TOKEN_ENCRYPTION_KEY --config wrangler.social-scheduler.jsonc
npx wrangler secret put YOUTUBE_CLIENT_ID --config wrangler.social-scheduler.jsonc
npx wrangler secret put YOUTUBE_CLIENT_SECRET --config wrangler.social-scheduler.jsonc
npx wrangler secret put TIKTOK_CLIENT_KEY --config wrangler.social-scheduler.jsonc
npx wrangler secret put TIKTOK_CLIENT_SECRET --config wrangler.social-scheduler.jsonc
npx wrangler secret put X_CLIENT_ID --config wrangler.social-scheduler.jsonc
npx wrangler secret put X_CLIENT_SECRET --config wrangler.social-scheduler.jsonc
npx wrangler deploy --config wrangler.social-scheduler.jsonc
```

For production, keep only the nine credentials above in
`.env.social-scheduler.prod`. `SOCIAL_SCHEDULER_BATCH_SIZE` is a normal
`vars` binding in `wrangler.social-scheduler.jsonc`; it must not be uploaded as
a secret. Validate and upload the secret file with:

```bash
npm run social-scheduler:secrets:prod
```

`SOCIAL_MEDIA_BUCKET` must point to the R2 bucket served from the HTTPS origin
in `SOCIAL_MEDIA_PUBLIC_BASE_URL`. Verify that origin or URL prefix in the
TikTok developer portal before using `PULL_FROM_URL`. Configure the
`social-publish/` prefix to expire after one day so provider copies do not become
permanent storage. Regenerate binding types after changing the Wrangler config
with `npm run social-scheduler:types`.

Run the scheduler locally with an ignored file containing the nine required
secrets (prefer staging credentials):

```bash
npm run social-scheduler:dev -- --env-file .env.social-scheduler.local
curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=*+*+*+*+*&format=json"
```

The application-side OAuth, feature flags, provider review, database migration,
and verification checklist are documented in `docs/social-scheduling-setup.md`.

## Video Generation Workflow

`workers/video-generation-workflow.ts` orchestrates video generation with
Cloudflare Workflows. Provider-heavy work runs in a separate executor Worker,
`workers/video-executor.ts` (`creatvid-video-executor`). The workflow reaches it
over the `VIDEO_EXECUTOR` service binding. Both the executor Worker and the
Next route `/api/internal/video-workflow/step` serve the same handler,
`lib/video-workflow/executor.ts`. The Next route is only the rollback path.

Why a separate Worker: the executor used to run inside the OpenNext app.
That's a ~37 MB bundle in a fixed 128 MB isolate, shared with site traffic.
Memory spikes killed the isolate, and in-flight steps failed with
`503 error code: 1102`. The executor bundle is ~5.5 MB with no Next/React code.
Never buffer whole media files in executor code; stream them to R2.

Executor Worker (`wrangler.video-executor.jsonc`):

- No public route (`workers_dev: false`). It's only reachable through the binding.
- Secrets are a filtered copy of `.env.prod` (provider keys, R2, Remotion/AWS,
  Supabase, `VIDEO_*` flags, `VIDEO_WORKFLOW_TRIGGER_SECRET`):

```bash
npm run video-executor:secrets:prod   # re-run whenever .env.prod changes
npm run video-executor:smoke          # optional: SDK primitives in local workerd (dev env)
npm run video-executor:deploy         # runs video-executor:check first
npm run video-executor:tail
```

Never run a plain `wrangler deploy --config wrangler.video-executor.jsonc`.
The `video-executor:*` scripts go through `scripts/video-executor.mjs`, which
builds the way the OpenNext app does (`WRANGLER_BUILD_PLATFORM=node`,
`WRANGLER_BUILD_CONDITIONS=workerd`). Wrangler's default browser resolution
bundles the AWS SDK's `xml-parser.browser.js`. That parser needs `DOMParser`,
which workerd lacks, so every R2 multipart upload fails with
`DOMParser is not defined`. `video-executor:check` rejects such a bundle.
`video-executor:smoke` runs each SDK primitive the executor uses inside local
workerd: R2 multipart/image/MP3 uploads, an R2 XML error, Supabase, OpenAI,
ElevenLabs, Replicate, Pexels, Pixabay and Remotion. It writes only `smoke/`
objects to the dev bucket and deletes them.

Deploy order: executor secrets, then the executor, then the workflow. The
workflow deploy fails if the bound service does not exist yet. An executor that
receives an action it does not know fails that step with "Unknown executor
action …; deploy the executor before the workflow", and the workflow treats an
empty executor result the same way. A deploy-order mix-up then fails clearly
instead of crashing later on undefined data. To roll back,
remove `services` from `wrangler.video-workflow.jsonc` and redeploy the
workflow. Steps then go to `VIDEO_WORKFLOW_EXECUTOR_URL` (the Next route) again.

Required shared secret:

- `VIDEO_WORKFLOW_TRIGGER_SECRET`

Required app env when using Cloudflare orchestration from Next.js:

- `VIDEO_ORCHESTRATOR=cloudflare`
- `VIDEO_WORKFLOW_URL`
- `VIDEO_WORKFLOW_TRIGGER_SECRET`
- optional `VIDEO_ORCHESTRATOR_FALLBACK=inngest`

Required Worker env:

- `VIDEO_WORKFLOW_TRIGGER_SECRET`
- `VIDEO_EXECUTOR` service binding (preferred), else
  `VIDEO_WORKFLOW_EXECUTOR_URL` or `NEXT_PUBLIC_APP_URL` so the Worker can
  call `/api/internal/video-workflow/step`

The production executor URLs are normal `vars` bindings in
`wrangler.video-workflow.jsonc`. Keep only `VIDEO_WORKFLOW_TRIGGER_SECRET` in
`.env.video-workflow.prod`, then upload it with:

```bash
npm run video-workflow:secrets:prod
```

Run locally (start the executor too; wrangler connects the binding locally):

```bash
npm run video-executor:dev
npm run video-workflow:dev
```

Start a local workflow instance after the Next app is also running:

```bash
curl -X POST http://localhost:8787/start \
  -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"generationId":"local-demo","userId":"user-id","prompt":"Hello CreatVid","generationMode":"moving_ai","durationSeconds":30,"scriptMode":false,"videoStyle":"cinematic","elevenLabsVoiceId":null,"musicTrackId":null,"captionStyleId":null,"aspect":"9:16"}'
```

Check status with the generation id:

```bash
curl "http://localhost:8787/status?generationId=local-demo" \
  -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET"
```

Deploy:

```bash
npm run video-workflow:deploy
```

### Diagnostics (read-only)

```bash
npm run video:error-report -- --hours 24        # errored runs grouped by video type + error
node --env-file=.env.prod scripts/check-voice-catalog.mjs --premade   # built-in voices pass submit validation
node --env-file=.env.prod scripts/narration-rate-report.mjs           # measured narration pace per language
```

- `video:error-report` joins each errored workflow run (`video-<generationId>`)
  to its generation's type, language and duration. It lists the raw step error
  and the failed attempts per step. The database keeps only the friendly message.
- `check-voice-catalog.mjs` checks every built-in voice with `voices.search`,
  the same lookup `validateGenerationVoice` uses at submit. A voice ElevenLabs
  retired or that search does not return fails here first. `--premade` lists
  replacement candidates.
- `narration-rate-report.mjs` is the data behind `unitsPerSecond` in
  `lib/video-script/locale.ts` and the directed/standard word budgets.

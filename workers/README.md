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
Cloudflare Workflows. Provider-heavy work still runs in the Next.js app through
the protected `/api/internal/video-workflow/step` executor.

Required shared secret:

- `VIDEO_WORKFLOW_TRIGGER_SECRET`

Required app env when using Cloudflare orchestration from Next.js:

- `VIDEO_ORCHESTRATOR=cloudflare`
- `VIDEO_WORKFLOW_URL`
- `VIDEO_WORKFLOW_TRIGGER_SECRET`
- optional `VIDEO_ORCHESTRATOR_FALLBACK=inngest`

Required Worker env:

- `VIDEO_WORKFLOW_TRIGGER_SECRET`
- `VIDEO_WORKFLOW_EXECUTOR_URL`, or `NEXT_PUBLIC_APP_URL` so the Worker can
  call `/api/internal/video-workflow/step`

The production executor URLs are normal `vars` bindings in
`wrangler.video-workflow.jsonc`. Keep only `VIDEO_WORKFLOW_TRIGGER_SECRET` in
`.env.video-workflow.prod`, then upload it with:

```bash
npm run video-workflow:secrets:prod
```

Run locally:

```bash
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

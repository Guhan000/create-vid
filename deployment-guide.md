# CreatVid Deployment Guide

This repo has three Cloudflare runtimes:

- Main app Worker: `wrangler.jsonc` / `creatvid`
- Video workflow Worker: `wrangler.video-workflow.jsonc` / `creatvid-video-workflow`
- Social scheduler Worker: `wrangler.social-scheduler.jsonc` / `creatvid-social-scheduler`

Local development should use local/dev Supabase and `localhost` Worker URLs. Production should use production Supabase, production Worker URLs, and production secrets.

## Local Setup

### 1. Local App Env

Use `.env.local` for the Next app.

Required local shape:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=YOUR_LOCAL_OR_DEV_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_LOCAL_OR_DEV_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_LOCAL_OR_DEV_SERVICE_ROLE_KEY

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=creat-vid1
R2_PUBLIC_BASE_URL=https://media.creatvid.com
NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL=https://media.creatvid.com/assets

OPENAI_API_KEY=...
ELEVENLABS_API_KEY=...
REPLICATE_API_TOKEN=...
PEXELS_API_KEY=...
PIXABAY_API_KEY=...

AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_REGION=us-east-1
AWS_REGION=us-east-1
REMOTION_FUNCTION_NAME=...
REMOTION_SERVE_URL=...
REMOTION_RENDER_MAX_WAIT_MS=2700000
REMOTION_POLL_INTERVAL_MS=2000
REMOTION_FRAMES_PER_LAMBDA=60

VIDEO_ORCHESTRATOR=cloudflare
VIDEO_WORKFLOW_URL=http://localhost:8787
VIDEO_WORKFLOW_TRIGGER_SECRET=local-secret

VIDEO_WORKFLOW_EXECUTOR_URL=http://localhost:3000/api/internal/video-workflow/step

SOCIAL_TOKEN_ENCRYPTION_KEY=...
YOUTUBE_CLIENT_ID=...
YOUTUBE_CLIENT_SECRET=...
YOUTUBE_REDIRECT_URI=http://localhost:3000/api/social/youtube/callback
```

### 2. Local Video Workflow Worker Env

Create `.dev.vars.video-workflow`:

```env
VIDEO_WORKFLOW_TRIGGER_SECRET=local-secret
VIDEO_WORKFLOW_EXECUTOR_URL=http://localhost:3000/api/internal/video-workflow/step
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Run the local workflow Worker:

```bash
npx wrangler dev --config wrangler.video-workflow.jsonc --env-file .dev.vars.video-workflow
```

Or use the package script if your shell already provides the same vars:

```bash
npm run video-workflow:dev
```

### 3. Local Social Scheduler Worker Env

Create `.dev.vars.social-scheduler`:

```env
SUPABASE_URL=YOUR_LOCAL_OR_DEV_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=YOUR_LOCAL_OR_DEV_SERVICE_ROLE_KEY
SOCIAL_TOKEN_ENCRYPTION_KEY=dev-social-token-key
YOUTUBE_CLIENT_ID=YOUR_DEV_YOUTUBE_CLIENT_ID
YOUTUBE_CLIENT_SECRET=YOUR_DEV_YOUTUBE_CLIENT_SECRET
SOCIAL_SCHEDULER_BATCH_SIZE=5
```

Local social scheduler is optional. Keep cron disabled in dev unless testing social posting.

Run it manually:

```bash
npx wrangler dev --config wrangler.social-scheduler.jsonc --env-file .dev.vars.social-scheduler
```

### 4. Run Local App

Terminal 1:

```bash
npm run dev
```

Terminal 2:

```bash
npx wrangler dev --config wrangler.video-workflow.jsonc --env-file .dev.vars.video-workflow
```

Open:

```text
http://localhost:3000
```

Local generation flow:

```text
localhost:3000 -> localhost:8787/start -> localhost:3000/api/internal/video-workflow/step -> local/dev Supabase
```

## Production Setup

### 1. Production Build Variables

Set these for the main app build:

```env
NEXT_PUBLIC_APP_URL=https://YOUR_PROD_DOMAIN
NEXT_PUBLIC_SUPABASE_URL=YOUR_PROD_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PROD_SUPABASE_ANON_KEY
NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL=https://media.creatvid.com/assets
```

### 2. Production App Runtime Variables / Secrets

Create a local ignored file like `.env.prod` for bulk upload.

```env
NEXT_PUBLIC_APP_URL=https://YOUR_PROD_DOMAIN
NEXT_PUBLIC_SUPABASE_URL=YOUR_PROD_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PROD_SUPABASE_ANON_KEY
NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL=https://media.creatvid.com/assets

SUPABASE_SERVICE_ROLE_KEY=YOUR_PROD_SERVICE_ROLE_KEY

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=creat-vid1
R2_PUBLIC_BASE_URL=https://media.creatvid.com

OPENAI_API_KEY=...
ELEVENLABS_API_KEY=...
REPLICATE_API_TOKEN=...
PEXELS_API_KEY=...
PIXABAY_API_KEY=...

AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_REGION=us-east-1
AWS_REGION=us-east-1
REMOTION_FUNCTION_NAME=...
REMOTION_SERVE_URL=...
REMOTION_RENDER_MAX_WAIT_MS=2700000
REMOTION_POLL_INTERVAL_MS=2000
REMOTION_FRAMES_PER_LAMBDA=60

VIDEO_ORCHESTRATOR=cloudflare
VIDEO_WORKFLOW_URL=https://workflow.YOUR_PROD_DOMAIN
VIDEO_WORKFLOW_TRIGGER_SECRET=YOUR_PROD_WORKFLOW_SECRET

SOCIAL_TOKEN_ENCRYPTION_KEY=YOUR_PROD_SOCIAL_TOKEN_KEY
YOUTUBE_CLIENT_ID=YOUR_PROD_YOUTUBE_CLIENT_ID
YOUTUBE_CLIENT_SECRET=YOUR_PROD_YOUTUBE_CLIENT_SECRET
YOUTUBE_REDIRECT_URI=https://YOUR_PROD_DOMAIN/api/social/youtube/callback
```

Upload app runtime secrets:

```bash
npx wrangler secret bulk .env.prod --config wrangler.jsonc
```

Check app secrets:

```bash
npx wrangler secret list --config wrangler.jsonc
```

### 3. Production Video Workflow Worker

Create `.env.video-workflow.prod`:

```env
VIDEO_WORKFLOW_TRIGGER_SECRET=YOUR_PROD_WORKFLOW_SECRET
VIDEO_WORKFLOW_EXECUTOR_URL=https://YOUR_PROD_DOMAIN/api/internal/video-workflow/step
NEXT_PUBLIC_APP_URL=https://YOUR_PROD_DOMAIN
```

Upload workflow secrets:

```bash
npx wrangler secret bulk .env.video-workflow.prod --config wrangler.video-workflow.jsonc
```

Deploy workflow Worker:

```bash
npm run video-workflow:deploy
```

Check workflow secrets:

```bash
npx wrangler secret list --config wrangler.video-workflow.jsonc
```

Attach a custom domain in Cloudflare Dashboard:

```text
Workers & Pages
-> creatvid-video-workflow
-> Settings
-> Domains & Routes
-> Add
-> Custom Domain
-> workflow.YOUR_PROD_DOMAIN
```

Production app env must use:

```env
VIDEO_WORKFLOW_URL=https://workflow.YOUR_PROD_DOMAIN
```

### 4. Production Social Scheduler Worker

Create production queue once:

```bash
npx wrangler queues create creatvid-social-posts
```

Create `.env.social-scheduler.prod`:

```env
SUPABASE_URL=YOUR_PROD_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=YOUR_PROD_SERVICE_ROLE_KEY
SOCIAL_TOKEN_ENCRYPTION_KEY=YOUR_PROD_SOCIAL_TOKEN_KEY
YOUTUBE_CLIENT_ID=YOUR_PROD_YOUTUBE_CLIENT_ID
YOUTUBE_CLIENT_SECRET=YOUR_PROD_YOUTUBE_CLIENT_SECRET
SOCIAL_SCHEDULER_BATCH_SIZE=25
```

Upload scheduler secrets:

```bash
npx wrangler secret bulk .env.social-scheduler.prod --config wrangler.social-scheduler.jsonc
```

Deploy scheduler Worker:

```bash
npm run social-scheduler:deploy
```

Check scheduler secrets:

```bash
npx wrangler secret list --config wrangler.social-scheduler.jsonc
```

The scheduler has cron enabled in `wrangler.social-scheduler.jsonc`:

```text
* * * * *
```

Do not deploy the production scheduler until Supabase prod social tables and YouTube OAuth are ready.

### 5. Production App Deploy

Run checks:

```bash
npm run lint
npx tsc --noEmit --pretty false
npm run build
```

Preview Cloudflare app locally:

```bash
npm run preview
```

Deploy app:

```bash
npm run deploy
```

## Remotion

Current package script:

```bash
npm run remotion:lambda:deploy-function
npm run remotion:lambda:deploy-site
```

For production stability, prefer a longer timeout function:

```bash
npx remotion lambda functions deploy --timeout=900 --memory=3008 --disk=8192
```

After deploying, update production app runtime env:

```env
REMOTION_FUNCTION_NAME=NEW_FUNCTION_NAME
REMOTION_SERVE_URL=NEW_SERVE_URL
```

Local and prod may share Remotion for now, but do not redeploy the shared Remotion site from experimental code.

## Supabase

Apply migrations to the production project:

```bash
npx supabase link --project-ref YOUR_PROD_PROJECT_REF
npx supabase db push
```

Configure Auth:

```text
Authentication -> URL Configuration
Site URL: https://YOUR_PROD_DOMAIN
Redirect URLs:
  https://YOUR_PROD_DOMAIN/**
  http://localhost:3000/**
```

Manual production test credits:

```sql
insert into public.credit_accounts (
  user_id,
  balance,
  plan_id,
  billing_interval,
  current_period_started_at,
  current_period_ends_at
)
values (
  'YOUR_USER_ID',
  5000,
  null,
  null,
  now(),
  now() + interval '30 days'
)
on conflict (user_id)
do update set
  balance = public.credit_accounts.balance + 5000,
  updated_at = now();

insert into public.credit_transactions (
  user_id,
  amount,
  balance_after,
  type,
  source,
  reference_id,
  description,
  metadata
)
select
  user_id,
  5000,
  balance,
  'adjustment',
  'manual_admin',
  'prod-test-credit',
  'Manual production test credits',
  '{"reason":"production testing before payments"}'::jsonb
from public.credit_accounts
where user_id = 'YOUR_USER_ID';
```

## Production Smoke Test

1. Check custom domains:

```bash
curl -I https://YOUR_PROD_DOMAIN
curl -I https://workflow.YOUR_PROD_DOMAIN
curl -I https://media.creatvid.com/assets/video-types/full_ai.webp
```

The workflow domain may return unauthorized or method-related output without auth. That is fine; it should be reachable.

2. Tail app Worker logs:

```bash
npx wrangler tail --config wrangler.jsonc
```

3. Tail video workflow logs:

```bash
npx wrangler tail --config wrangler.video-workflow.jsonc
```

4. Generate one short production video:

```text
Mode: moving
Duration: 30s
Quality: low/high
Captions: on
Music: optional
```

5. Verify Supabase production row progresses:

```text
scripting -> voice -> images -> rendering -> completed
```

6. Confirm output:

```text
Dashboard history shows completed video
Video plays from public R2/Remotion output URL
Credits were debited
Failed jobs refund credits
```

## Useful Checks

List app secrets:

```bash
npx wrangler secret list --config wrangler.jsonc
```

List video workflow secrets:

```bash
npx wrangler secret list --config wrangler.video-workflow.jsonc
```

List scheduler secrets:

```bash
npx wrangler secret list --config wrangler.social-scheduler.jsonc
```

Deploy only video workflow:

```bash
npm run video-workflow:deploy
```

Deploy only scheduler:

```bash
npm run social-scheduler:deploy
```

Deploy only main app:

```bash
npm run deploy
```

Local app + local workflow:

```bash
npm run dev
npx wrangler dev --config wrangler.video-workflow.jsonc --env-file .dev.vars.video-workflow
```

## Separation Rule

Use this mental model:

```text
local app -> local workflow -> local app executor -> local/dev Supabase
prod app -> prod workflow -> prod app executor -> prod Supabase
prod scheduler -> prod queue -> prod Supabase
```

Never point local workflow or scheduler at production Supabase unless intentionally testing production.

# deployment after editing variables
npx wrangler secret bulk .env.prod --config wrangler.jsonc
npm run deploy

npm run credits-scheduler:secrets:prod
npm run credits-scheduler:deploy

npm run social-scheduler:secrets:prod
npm run social-scheduler:deploy

npm run video-executor:secrets:prod
npm run video-executor:deploy
npm run video-workflow:deploy

npm run video-workflow:secrets:prod
npm run video-workflow:deploy
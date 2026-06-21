# Social Scheduler Worker

Cloudflare Cron dispatches due rows from `scheduled_posts` every minute and
pushes them into the `creatvid-social-posts` queue. The queue consumer uploads
the completed `video_generations.video_url` MP4 to YouTube and updates Supabase.

Required Cloudflare secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SOCIAL_TOKEN_ENCRYPTION_KEY`
- `YOUTUBE_CLIENT_ID`
- `YOUTUBE_CLIENT_SECRET`

Queue setup:

```bash
wrangler queues create creatvid-social-posts
npx wrangler secret put SUPABASE_URL --config wrangler.social-scheduler.jsonc
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config wrangler.social-scheduler.jsonc
npx wrangler secret put SOCIAL_TOKEN_ENCRYPTION_KEY --config wrangler.social-scheduler.jsonc
npx wrangler secret put YOUTUBE_CLIENT_ID --config wrangler.social-scheduler.jsonc
npx wrangler secret put YOUTUBE_CLIENT_SECRET --config wrangler.social-scheduler.jsonc
npx wrangler deploy --config wrangler.social-scheduler.jsonc
```

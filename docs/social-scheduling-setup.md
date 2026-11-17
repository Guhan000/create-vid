# Social scheduling setup

CreatVid supports one scheduled video targeting any combination of YouTube,
Instagram Reels, Facebook Page Reels, Threads, TikTok, and X. Each destination is tracked independently, so a
failure on one platform does not undo a successful publish on another.

Instagram, Facebook, Threads, TikTok, and X are disabled by default. Keep them limited to test users
until provider review is complete.

## 1. Apply the database migration

Apply `supabase/migrations/20261011120000_expand_social_scheduling_platforms.sql`
and `supabase/migrations/20261012120000_add_facebook_threads_scheduling.sql`
and `supabase/migrations/20261013120000_add_x_scheduling.sql`
to the same Supabase project used by the app and Worker. It adds target-specific
settings and attempts, partial-success status, and a transactional scheduling
RPC. Back up production and apply this in staging first.

## 2. Configure the Meta app

In Meta for Developers, add **Instagram API with Instagram Login** and configure
Business Login for Instagram. The connected Instagram account must be a
Professional account (Business or Creator); consumer accounts cannot publish.

Use this exact production redirect URI:

```text
https://creatvid.com/api/social/instagram/callback
```

Request Advanced Access for:

- `instagram_business_basic`
- `instagram_business_content_publish`

Add the production privacy policy, terms, and data-deletion URLs in the Meta app
settings. Add your own Instagram Professional account as an app tester while the
app is in development mode. Meta review normally requires reviewer instructions,
a test account, and a screen recording showing connect, schedule, publish, and
disconnect.

Copy the app ID and app secret into the Next.js application environment as
`INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET`. Optionally set
`INSTAGRAM_REDIRECT_URI`; otherwise CreatVid derives it from
`NEXT_PUBLIC_APP_URL`.

### Facebook Pages

In the same Meta developer app, add **Facebook Login for Business**. Under
Configurations, create a configuration using **User access token**, allow the
Pages asset, and include the three permissions below. Copy its Configuration ID
into `FACEBOOK_LOGIN_CONFIG_ID`. Configure this exact redirect URI:

```text
https://creatvid.com/api/social/facebook/callback
```

Request Advanced Access for:

- `pages_show_list`
- `pages_read_engagement`
- `pages_manage_posts`

The Facebook connection is Page-only. The tester must have a Page and a Page
role/task that can create content. CreatVid imports every Page returned by
`/me/accounts`; each Page then appears as a separate destination. Personal
Facebook profiles cannot be scheduled through this publishing flow.

Set `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_LOGIN_CONFIG_ID`, and
optionally `FACEBOOK_REDIRECT_URI`. The Worker stores and uses Page access
tokens and does not need the Meta app secret.

### Threads

Add the Threads use case to the Meta app and configure this exact redirect URI:

```text
https://creatvid.com/api/social/threads/callback
```

Request Advanced Access for only:

- `threads_basic`
- `threads_content_publish`

Add the tester's Threads account under the Threads use-case roles while the app
is in development. Set `THREADS_APP_ID`, `THREADS_APP_SECRET`, and optionally
`THREADS_REDIRECT_URI`. Threads exposes its own app ID and app secret in the
Meta dashboard; use those values even when all products live in one Meta app.

Complete Meta Business Verification once for the business. App Review is then
submitted for the individual Instagram, Facebook, and Threads permissions,
with one coherent reviewer recording and reviewer instructions covering all
three flows.

## 3. Configure the TikTok app

In TikTok for Developers, add **Login Kit** and **Content Posting API**, enable
Direct Post, and configure this exact web redirect URI:

```text
https://creatvid.com/api/social/tiktok/callback
```

Request approval for these scopes:

- `user.info.basic`
- `video.publish`

TikTok restricts unaudited Direct Post clients to private visibility. Complete
the Content Posting API audit before enabling public publishing. The review flow
must show current creator identity, provider-returned visibility choices,
interaction controls, commercial-content declarations, explicit consent, and
the AI-generated disclosure.

CreatVid gives TikTok an HTTPS media URL under `media.creatvid.com`. In the
TikTok developer portal, verify ownership of that exact domain or URL prefix;
otherwise `PULL_FROM_URL` requests fail with `url_ownership_unverified`.

Copy the client key and client secret into the app and Worker environments as
`TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`. Optionally set
`TIKTOK_REDIRECT_URI`; otherwise it is derived from `NEXT_PUBLIC_APP_URL`.

Before submitting TikTok for audit, record a complete flow that shows: the
creator identity returned by TikTok; every visibility option returned by the
creator-info endpoint; disabled comment, Duet, and Stitch controls; the video
duration check; commercial-content declarations; Music Usage Confirmation;
explicit publish consent; the AI-generated disclosure; scheduling; the final
private test post; and disconnect. The review account must be a real, active
TikTok account controlled by the reviewer or provided test credentials. Do not
hard-code public visibility during unaudited testing, add CreatVid watermarks,
or let users publish without reviewing the provider-returned settings.

## 4. Configure the X app

Create an app in the X Developer Console and enable **OAuth 2.0** user
authentication. Use the confidential web-app client and configure **Read and
write** app permissions. Add this exact production callback URI:

```text
https://creatvid.com/api/social/x/callback
```

CreatVid requests only these OAuth 2.0 scopes:

- `tweet.read`
- `tweet.write`
- `users.read`
- `media.write`
- `offline.access`

`media.write` is required for video upload, and `offline.access` is required so
the Worker can refresh the short-lived access token when a scheduled post is
due. Add `https://creatvid.com`, the Privacy Policy, Terms, and Data Deletion
URLs in the app settings. Enable the API billing or access required by the X
Developer Console before live tests.

Copy the OAuth 2.0 client ID and client secret—not the API key/secret or app-only
Bearer Token—into the app and Worker environments as `X_CLIENT_ID` and
`X_CLIENT_SECRET`. Optionally set `X_REDIRECT_URI`; otherwise it is derived from
`NEXT_PUBLIC_APP_URL`.

For local OAuth through a Cloudflare Tunnel, use the same HTTPS tunnel origin in
both `NEXT_PUBLIC_APP_URL` and `X_REDIRECT_URI`, and add that exact callback to
the X app. Quick Tunnel hostnames change on restart, so a named tunnel is more
reliable for repeat testing.

## 5. Configure the Next.js application

Set these server-side values in staging and production. Never prefix secrets
with `NEXT_PUBLIC_` and never commit them.

```dotenv
NEXT_PUBLIC_APP_URL=https://creatvid.com
INSTAGRAM_APP_ID=...
INSTAGRAM_APP_SECRET=...
INSTAGRAM_REDIRECT_URI=https://creatvid.com/api/social/instagram/callback
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
FACEBOOK_LOGIN_CONFIG_ID=...
FACEBOOK_REDIRECT_URI=https://creatvid.com/api/social/facebook/callback
THREADS_APP_ID=...
THREADS_APP_SECRET=...
THREADS_REDIRECT_URI=https://creatvid.com/api/social/threads/callback
TIKTOK_CLIENT_KEY=...
TIKTOK_CLIENT_SECRET=...
TIKTOK_REDIRECT_URI=https://creatvid.com/api/social/tiktok/callback
X_CLIENT_ID=...
X_CLIENT_SECRET=...
X_REDIRECT_URI=https://creatvid.com/api/social/x/callback

# Production (since 2026-11-13): all five platforms live for every user.
# Set these as Worker secrets, not plaintext dashboard vars, so a git deploy
# doesn't drop them. YouTube needs no flag. X is never offered:
# lib/social/platforms.ts keeps it off whatever SOCIAL_X_ENABLED says.
SOCIAL_INSTAGRAM_ENABLED=true
SOCIAL_FACEBOOK_ENABLED=true
SOCIAL_THREADS_ENABLED=true
SOCIAL_TIKTOK_ENABLED=true

# Staging / provider review: set the flags above to false and allow-list
# testers instead. Comma-separated Supabase user UUIDs.
SOCIAL_INSTAGRAM_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_FACEBOOK_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_THREADS_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_TIKTOK_BETA_USER_IDS=uuid-1,uuid-2
```

The existing `SOCIAL_TOKEN_ENCRYPTION_KEY` must remain identical in the Next.js
app and Social Scheduler Worker. Changing it invalidates stored provider tokens.

## 6. Configure and deploy the Worker

Ensure the R2 bucket `creat-vid1` has the custom domain
`https://media.creatvid.com`, then create both queues:

```bash
npx wrangler queues create creatvid-social-posts
npx wrangler queues create creatvid-social-posts-dlq
```

Add a one-day lifecycle rule for the temporary provider-copy objects (this does
not affect the original rendered videos outside the `social-publish/` prefix):

```bash
npx wrangler r2 bucket lifecycle add creat-vid1 delete-social-publish social-publish/ --expire-days 1
```

Create the ignored file `.env.social-scheduler.prod` containing only:

```dotenv
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
SOCIAL_TOKEN_ENCRYPTION_KEY=...
YOUTUBE_CLIENT_ID=...
YOUTUBE_CLIENT_SECRET=...
TIKTOK_CLIENT_KEY=...
TIKTOK_CLIENT_SECRET=...
X_CLIENT_ID=...
X_CLIENT_SECRET=...
```

Then upload secrets and deploy:

```bash
npm run social-scheduler:secrets:prod
npm run social-scheduler:deploy
```

## 7. Local end-to-end verification

Use a staging Supabase project and dedicated provider test accounts. Do not point
the local Worker at production while testing queue or retry behavior.

1. Put the current HTTPS Cloudflare Tunnel origin in the app's `.env.local` as
   `NEXT_PUBLIC_APP_URL`, set each provider redirect URI to that origin, and add
   each exact callback URL in the corresponding provider portal.
2. Keep every global `SOCIAL_*_ENABLED` flag `false`; add only your Supabase user
   UUID to each platform's `SOCIAL_*_BETA_USER_IDS` value.
3. Apply all three social scheduling migrations to staging.
4. Start the Next.js app with `npm run dev` and expose port 3000 through the
   tunnel.
5. Create an ignored `.env.social-scheduler.local` containing the same nine
   Worker secrets listed above, but using the staging Supabase URL and service
   role key. Start the Worker in a second terminal:

   ```bash
   npm run social-scheduler:dev -- --env-file .env.social-scheduler.local
   ```

6. Connect the test account from the Schedule Post dashboard and schedule a
   completed video at least two minutes ahead. Once it is due, trigger the local
   Cron handler:

   ```bash
   curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=*+*+*+*+*&format=json"
   ```

   The local producer writes the target to Wrangler's local queue, and the same
   Worker runs the queue consumer. Watch its logs and the staging
   `scheduled_post_targets` row until it becomes `published` or `failed`.

Local execution does not bypass provider restrictions. TikTok still requires a
verified `media.creatvid.com` source for `PULL_FROM_URL`, and X still requires
the configured OAuth scopes and API access.

## 8. Staging verification

Use dedicated test accounts and a short, rights-cleared 9:16 MP4. For each
platform, connect, refresh the dashboard, disconnect, reconnect, and confirm the
right account identity appears. Never use production creator accounts for the
first publish tests.

Run these publish cases at least two minutes in the future:

1. Instagram only: verify caption, Reel appearance, Feed sharing choice, link,
   published status, and the "AI info" label on the Reel (the Worker sends
   `is_ai_generated=true`; the target's `metadata.aiLabel` is `true`). If it's
   `false`, Meta rejected the flag: look for `instagram_ai_label_rejected` in the
   Worker logs. The Reel still posts, just without the label.
2. Facebook only: use a 9:16, 4–60 second video and verify the selected Page,
   title, description, Reel appearance, final link, and status.
3. Threads only: verify the selected profile, text, video, final permalink,
   and refreshed long-lived token behavior.
4. TikTok only: test every visibility returned for the account, disabled
   interaction controls, brand declarations, consent, AI label, duration limit,
   and final link/status. During unaudited testing, expect private-only posting.
5. X only: connect through OAuth 2.0 PKCE, verify the correct `@username`,
   schedule a short MP4 with and without text, and confirm chunked media
   processing, the AI-media disclosure, final post link, token refresh, and
   disconnect/revocation behavior.
6. All six platforms: verify six independent targets and one parent status.
7. Partial failure: deliberately use an unavailable test destination and verify
   successful destinations stay published while only the failed target offers
   Retry.
8. Cancellation: cancel before dispatch and confirm no provider receives it.
9. Token expiry/revocation: revoke each provider connection, confirm a clear
   reconnect error, and confirm disconnect removes account tokens and stored
   external target identifiers.
10. Timing: verify at least two time zones and the one-minute dispatch window.
11. Operations: inspect Worker structured logs, queue backlog, DLQ, R2 object,
   Supabase target attempt counts, and parent `partially_published` aggregation.

After provider approvals and staging sign-off, enable one global flag at a time,
watch the first production publishes, and retain the per-user beta allowlists as
a rollback path.

# Social scheduling setup

CreatVid supports one scheduled video targeting any combination of YouTube,
Instagram Reels, Facebook Page Reels, Threads, and TikTok. Each destination is tracked independently, so a
failure on one platform does not undo a successful publish on another.

Instagram, Facebook, Threads, and TikTok are disabled by default. Keep them limited to test users
until provider review is complete.

## 1. Apply the database migration

Apply `supabase/migrations/20261011120000_expand_social_scheduling_platforms.sql`
and `supabase/migrations/20261012120000_add_facebook_threads_scheduling.sql`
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

## 4. Configure the Next.js application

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

# Keep global flags false during review.
SOCIAL_INSTAGRAM_ENABLED=false
SOCIAL_FACEBOOK_ENABLED=false
SOCIAL_THREADS_ENABLED=false
SOCIAL_TIKTOK_ENABLED=false

# Comma-separated Supabase user UUIDs for testers.
SOCIAL_INSTAGRAM_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_FACEBOOK_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_THREADS_BETA_USER_IDS=uuid-1,uuid-2
SOCIAL_TIKTOK_BETA_USER_IDS=uuid-1,uuid-2
```

The existing `SOCIAL_TOKEN_ENCRYPTION_KEY` must remain identical in the Next.js
app and Social Scheduler Worker. Changing it invalidates stored provider tokens.

## 5. Configure and deploy the Worker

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
```

Then upload secrets and deploy:

```bash
npm run social-scheduler:secrets:prod
npm run social-scheduler:deploy
```

## 6. Staging verification

Use dedicated test accounts and a short, rights-cleared 9:16 MP4. For each
platform, connect, refresh the dashboard, disconnect, reconnect, and confirm the
right account identity appears. Never use production creator accounts for the
first publish tests.

Run these publish cases at least two minutes in the future:

1. Instagram only: verify caption, Reel appearance, Feed sharing choice, link,
   and published status.
2. Facebook only: use a 9:16, 4–60 second video and verify the selected Page,
   title, description, Reel appearance, final link, and status.
3. Threads only: verify the selected profile, text, video, final permalink,
   and refreshed long-lived token behavior.
4. TikTok only: test every visibility returned for the account, disabled
   interaction controls, brand declarations, consent, AI label, duration limit,
   and final link/status. During unaudited testing, expect private-only posting.
5. All five platforms: verify five independent targets and one parent status.
6. Partial failure: deliberately use an unavailable test destination and verify
   successful destinations stay published while only the failed target offers
   Retry.
7. Cancellation: cancel before dispatch and confirm no provider receives it.
8. Token expiry/revocation: revoke each provider connection, confirm a clear
   reconnect error, and confirm disconnect removes account tokens and stored
   external target identifiers.
9. Timing: verify at least two time zones and the one-minute dispatch window.
10. Operations: inspect Worker structured logs, queue backlog, DLQ, R2 object,
   Supabase target attempt counts, and parent `partially_published` aggregation.

After provider approvals and staging sign-off, enable one global flag at a time,
watch the first production publishes, and retain the per-user beta allowlists as
a rollback path.

# Production release runbook: video quality v2 → AI Film / AI Clip → capacity queue

One checklist for everything built since branch `video-quality-phase-1`
(merged to `main` as PR #25 on 2026-11-01) plus branch `video-quality-phase-2`:

| Area | What ships | Switch (prod start value) |
|---|---|---|
| Pipeline v2 (PR #25) | Remotion polish, natural duration, UGC/3D single take, Full AI on Pro, continuity, genres + 10 styles, v2 credits, 3D Story | `VIDEO_PIPELINE_V2` (`allowlist`) |
| Captions v2 | new caption look, 9 styles, Off/Text/Box highlight (v2 rows only) | follows `VIDEO_PIPELINE_V2` |
| AI Film + AI Clip | two no-voiceover modes, reference uploads | `VIDEO_AI_MODES` (`allowlist`) |
| Capacity queue | voice/music previews from R2, provider gates, plan priority, queue UI, 60-min refund | `VIDEO_CAPACITY_MODE` (`shadow`) |

Detail lives in `docs/video-pipeline-v2.md` (features) and
`docs/video-queue-rollout.md` (queue). This file is the order of operations.

Rules that always apply:
- **Migrations run in the Supabase SQL editor**, never `supabase db push`, and
  **before** merging to `main` (a merge to `main` auto-deploys the Next app).
- New `NEXT_PUBLIC_*` values go in the Cloudflare **build** variables, not only `.env.prod`.
- Workers deploy in this order: **executor → workflow**. The workflow calls
  executor actions that only the new executor knows.

---

## Step 1: Local pre-flight (free, ~10 min)

```bash
git checkout video-quality-phase-2 && git pull
npm ci
npx tsc --noEmit
npm run lint
npm run test:video-queue        # queue: migration, ledger, workflow slots, dashboard
npm run test:video-queue-load   # 50 / 200-video load simulation (~30 s)
npm run test:ai-modes           # AI Film + AI Clip
npm run test:pipeline-v2        # v2 pipeline, 3D Story, captions v2
npm run test:video-quality
npm run test:video-visuals
npm run test:video-audio        # includes voice + music preview checks
npm run test:video-script
npm run test:video-timing
npm run test:billing
npm run test:dashboard-hydration
npm run test:video-render       # real Chromium render (needs Chrome locally)
npm run billing:margin          # v2 + AI rate cards stay above the 50% floor
npm run build                   # same build Cloudflare will run
```

`npm run test:social` has a known failure that predates these branches
(five platforms listed vs two live): not a blocker.

Validate the prod env combination (prints `"valid": true`):

```bash
node --env-file=.env.prod scripts/check-video-quality-env.mjs
```

---

## Step 2: Prod database

### 2a. See what prod already has

Prod has no migration history table, so check by column. Run in the **prod**
SQL editor:

```sql
select m.migration,
       exists (select 1 from information_schema.columns c
               where c.table_schema = 'public' and c.table_name = m.tbl and c.column_name = m.col) as applied
from (values
  ('20261020100000_add_video_generation_jobs',            'video_generation_jobs', 'job_key'),
  ('20261030120000_yearly_upfront_credits',               'billing_paid_terms',    'credit_schedule'),
  ('20261101120000_pipeline_v2_foundation',               'video_generations',     'pipeline_version'),
  ('20261101130000_duration_mode',                        'video_generations',     'duration_mode'),
  ('20261101140000_presenter_voice_engine_scene_sound',   'video_generations',     'voice_engine'),
  ('20261101150000_genre_and_continuity',                 'video_generations',     'recurring_subject'),
  ('20261101160000_character_story',                      'video_generations',     'story_plan'),
  ('20261102120000_ai_film_and_clip',                     'video_generations',     'ai_clip_settings'),
  ('20261102130000_video_queue_state',                    'video_generations',     'queued_at')
) as m(migration, tbl, col)
order by 1;
```

If either October row says `false`, stop: the October quality migrations
(`docs/video-quality-phase-8.md` §1) were never applied to prod and need
review first.

### 2b. Run the missing November migrations, in order

Paste each file into the prod SQL editor and run it. **All seven November
files are safe to run again** (every column, constraint and trigger is
guarded), so if unsure, run it.

1. `supabase/migrations/20261101120000_pipeline_v2_foundation.sql`
2. `supabase/migrations/20261101130000_duration_mode.sql`
3. `supabase/migrations/20261101140000_presenter_voice_engine_scene_sound.sql`
4. `supabase/migrations/20261101150000_genre_and_continuity.sql`
5. `supabase/migrations/20261101160000_character_story.sql`
6. `supabase/migrations/20261102120000_ai_film_and_clip.sql` (also run the
   verification queries at the bottom of the file)
7. `supabase/migrations/20261102130000_video_queue_state.sql`

### 2c. Verify

Re-run the 2a query: every row `true`. Then:

```sql
-- AI families allowed; queue trigger present.
select pg_get_constraintdef(oid) like '%ai_clip%' as families_ok
from pg_constraint where conname = 'video_generations_generator_family_check';
select tgname from pg_trigger where tgname = 'video_generations_clear_queue_state';

-- Your prod user id, for the allowlists in Step 3.
select id, email from auth.users where email = 'YOUR_EMAIL';
```

---

## Step 3: Prod environment variables

### 3a. Next app: Cloudflare dashboard (the `creatvid` Worker)

Add as runtime **Variables** (Settings → Variables and Secrets). Keep
`.env.prod` in sync (it feeds the executor in 3b).

| Variable | Prod start value | Notes |
|---|---|---|
| `VIDEO_PIPELINE_V2` | `allowlist` | `off` / `allowlist` / `on`; decides the pipeline when a video is created |
| `VIDEO_PIPELINE_V2_USER_IDS` | your prod user id | comma-separated |
| `VIDEO_AI_MODES` | `allowlist` | shows AI Film / AI Clip tabs, pages, uploads |
| `VIDEO_AI_MODES_USER_IDS` | your prod user id | |

Unchanged and must already exist: `VIDEO_ORCHESTRATOR=cloudflare`,
`VIDEO_WORKFLOW_URL`, `VIDEO_WORKFLOW_TRIGGER_SECRET`, `R2_*`,
`NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL` (default `https://media.creatvid.com/assets`).

Optional build variable: `NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL`. Leave it unset;
the default `https://media.creatvid.com` is where the library lives. Set it only
if `MUSIC_LIBRARY_BASE_URL` points somewhere else.

Do **not** set `STOCK_VIDEO_MAX_LONG_EDGE` in prod (a local-dev bandwidth cap).

### 3b. Executor Worker: filtered copy of `.env.prod`

Nothing new is **required**. Optional tuning (unset = the tested default):

| Variable | Default when unset | When to set |
|---|---|---|
| `VIDEO_FLUX2_RESOLUTION` | provider default | `"2 MP"` for sharper FLUX 2 images (~+$0.015 per Pro image) |
| `VIDEO_FLUX2_REFERENCE_PARAM` | `input_images` | `off` sends no references (FLUX 3 removed 2026-11-22) |
| `VIDEO_PRO_PROMPT_UPSAMPLER` | `turbo` | `max` to test, `off` to disable |
| `VIDEO_STORY_SPEAKING_MODEL` | `avatar` | `reference` reverts 3D Story speaking shots |
| `VIDEO_TRANSITION_SFX_ENABLED` | off | `true` **only after** all 7 sound files are uploaded (Step 4) |

Push `.env.prod` to the executor (only matching keys are sent):

```bash
npm run video-executor:secrets:prod
```

### 3c. Workflow Worker: `wrangler.video-workflow.jsonc` (committed)

Already set in the file; change only by editing and redeploying the workflow:

| Var | Value | Meaning |
|---|---|---|
| `VIDEO_CAPACITY_MODE` | `shadow` | measure only; switch to `on` in Step 8 |
| `VIDEO_CAPACITY_VOICE_UNITS` | `10` | ElevenLabs Creator; `20` after upgrading to Pro |
| `VIDEO_CAPACITY_TRANSCRIPTION_SLOTS` | `15` | speech-to-text pool |
| `VIDEO_CAPACITY_RENDER_UNITS` | `800` | of AWS Lambda's 1000 |
| `VIDEO_CAPACITY_MEDIA_PER_MINUTE` | `300` | Replicate allows 600 |

Secret `VIDEO_WORKFLOW_TRIGGER_SECRET` is unchanged. Don't put
`VIDEO_CAPACITY_*` in `.env.prod`: the workflow reads the file above.

### 3d. Credit scheduler

No env change (deploy only, Step 5).

---

## Step 4: Media assets (R2 bucket `creat-vid1` → `media.creatvid.com`)

Measured on the public CDN on 2026-11-03:

| Asset | Status | To do |
|---|---|---|
| ElevenLabs voice list + English previews | ✅ present | re-run only after adding/removing voices |
| Music library (36 tracks, full length, `?v=2`) | ✅ done 2026-11-02 | bump `MUSIC_LIBRARY_VERSION` if replaced again |
| Style thumbnails `assets/video-style/<id>.webp` | ⚠️ 10 / 20 (the 10 new styles missing) | run 4a |
| Pruna voice previews `assets/voice-previews/pruna/` | ✅ 30 / 30 (re-checked 2026-11-03) | 4b only if you add voices |
| AI Film / AI Clip samples `assets/sample-video/ai-film.mp4`, `ai-clip.mp4` | ❌ missing | 4c |
| Transition sounds `sfx/*.mp3` | ❌ 0 / 7 | optional, 4d |

Wrangler can hang after an upload finishes; prefix uploads with
`WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first`, add
`< /dev/null`, and don't pass `--cache-control` (wrangler 4.122 rejects it).

**4a. Style thumbnails** (~$0.30; makes only the styles missing on the CDN):
```bash
node --env-file=.env.prod scripts/generate-style-thumbnails.mjs --dry-run   # lists the 10, no cost
node --env-file=.env.prod scripts/generate-style-thumbnails.mjs
# look at tmp/style-thumbnails/*.webp, then run the printed upload + verify loops
# (bucket creat-vid1, key assets/video-style/<id>.webp)
```
Until uploaded, the new style cards show a placeholder (not broken).

**4b. Pruna voice previews** (makes only voices missing on the CDN, ~$0.06 each; `--all` for all 30):
```bash
node --env-file=.env.prod scripts/generate-pruna-voice-previews.mjs --dry-run
node --env-file=.env.prod scripts/generate-pruna-voice-previews.mjs        # default portrait: avatars/Bea.webp
```
Also confirm the voice enums still match Replicate: `REPLICATE_API_TOKEN=... node scripts/check-pruna-voices.mjs`.

**4c. Sample videos:** upload one finished AI Film and one AI Clip from your
dev tests. Match the existing samples: 9:16, 1080×1920, H.264 MP4, ~30 s or less.
```bash
# optional: smaller file that starts playing sooner
ffmpeg -i film.mp4 -c:v libx264 -crf 23 -preset slow -c:a aac -b:a 128k -movflags +faststart ai-film.mp4
WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first timeout 180 npx wrangler r2 object put \
  "creat-vid1/assets/sample-video/ai-film.mp4" --file ai-film.mp4 --content-type video/mp4 --remote < /dev/null
# same for ai-clip.mp4 -> creat-vid1/assets/sample-video/ai-clip.mp4
curl -s -o /dev/null -w '%{http_code}\n' https://media.creatvid.com/assets/sample-video/ai-film.mp4
```
Until then the right rail shows "Sample video unavailable".

**4d. Transition sounds (optional, ~7 s of ElevenLabs sound effects):** short
whoosh / impact / flicker sounds under the scene transitions of v2 videos. The v2
Faceless form already shows a "Transition sound" toggle (on by default); it does
nothing until these files exist and the flag is on.
```bash
node --env-file=.env.prod scripts/generate-transition-sfx.mjs
# listen to tmp/transition-sfx/sfx/*.mp3, run the printed uploads (creat-vid1/sfx/...) and verify loop
```
Leave the flag unset until all 7 files return 200: a missing file fails the render.

Check any asset: `curl -s -o /dev/null -w '%{http_code}\n' https://media.creatvid.com/assets/video-style/film-noir.webp`

---

## Step 5: Deploy (in this order)

On this machine wrangler can finish its work and then never exit.
`video-executor:deploy`, `video-workflow:deploy` and `credits-scheduler:deploy`
run it through `scripts/wrangler-safe.mjs`: output is live, and once wrangler
prints `Current Version ID:` (or `--dry-run: exiting now.`) it gets 8 s to exit
and is then stopped (`[wrangler-safe] wrangler finished but did not exit`).
That message after the version id is normal. Run the one-time
`npx wrangler telemetry disable` too.

1. **Remotion site** (the composition changed: v2 polish, 3D Story, captions v2):
   ```bash
   npm run remotion:lambda:deploy-site    # with the prod AWS/Remotion credentials loaded, as for earlier deploys
   ```
   The site name is fixed (`creat-vid`), so the serve URL should not change.
   Confirm the printed URL equals `REMOTION_SERVE_URL` in `.env.prod`; if it
   differs, update it in `.env.prod` and the Cloudflare app vars and re-run 3b.
   (If dev and prod share this site and you already redeployed it for dev
   testing, it is already live; redeploying from this branch is still safe.)
   The Lambda function itself does not need redeploying.
2. **Executor Worker:**
   ```bash
   npm run video-executor:secrets:prod   # if not done in 3b
   npm run video-executor:deploy         # builds, checks the bundle, deploys
   ```
3. **Workflow Worker** (adds the capacity Durable Object):
   ```bash
   WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first \
     npx wrangler deploy --dry-run --config wrangler.video-workflow.jsonc
   npm run video-workflow:deploy
   ```
4. **Next app:** open the PR `video-quality-phase-2` → `main` and merge
   (Cloudflare git build deploys it). Migrations (Step 2) and dashboard vars
   (Step 3a) must already be done.
5. **Credit scheduler** (stalled sweep now skips queued videos; adds the 70-min queue backstop):
   ```bash
   npm run credits-scheduler:deploy
   ```

### 5b. Smoke checks right after deploying

```bash
set -a; source .env.prod; set +a     # loads VIDEO_WORKFLOW_URL / VIDEO_WORKFLOW_TRIGGER_SECRET into this shell
curl -s "$VIDEO_WORKFLOW_URL/health"                                                 # {"ok":true,...}
curl -s -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" "$VIDEO_WORKFLOW_URL/capacity"
#   -> "mode":"shadow", gates voice/transcription/media/render with their limits
curl -s https://creatvid.com | grep -o 'https://creatvid.com/[^"]*' | head -3     # canonicals are creatvid.com
npm run credits-scheduler:tail      # next */15 run logs stalled_generation_sweep_completed + queue_timeout_sweep_completed
```

---

## Step 6: Test in prod (your allowlisted account)

Watch logs while testing: `npm run video-executor:tail` (executor) and the
workflow Worker logs in the Cloudflare dashboard. After each video, confirm
`provider_cost_usd` is set on its row.

### 6a. Previews (every create page)
- [ ] Voice picker plays instantly on Faceless, Gameplay, UGC, 3D Character
      (labelled "English preview"); no request to `/api/faceless/voice-preview` in DevTools.
- [ ] Music picker plays the R2 file (`...mp3?v=2`), stops by itself at ~10 s.
- [ ] 3D Character / UGC CreatVid (Pruna) voices play.

### 6b. Pipeline v2 (one video per mode)

| Mode | Check | Expected credits (30 s, all options on) |
|---|---|---|
| Faceless Moving | transitions visible, captions v2 (Spotlight, 83% bottom), length = target ± 7 s, ends on a full line | v1 rate (unchanged) |
| Faceless Animated AI (Full AI) | 768p Pro clips, soft scene sound, recurring character consistent; long scenes cut to a 2nd angle | 550 High / 950 Ultra |
| Faceless Stock | no slow-motion; short clips chain | v1 rate |
| Gameplay | clips of the same game chain past 30 s, no looping | v1 rate |
| UGC | one continuous take, lips in sync across camera changes; CreatVid voice in a non-English supported language | 600 / 900 |
| 3D Character, Talking | single take, 24 fps | 650 / 975 |
| 3D Character, Story | scenes with camera motion, only the main character speaks, lips match narration, no second voice under it | 650 / 975 |

Also:
- [ ] **Auto length** shows the confirm dialog with length + credits before charging.
- [ ] **Genre** (e.g. Horror) changes hook, structure, voice delivery, transition, grade; Auto fills `resolved_genre`.
- [ ] **Music source**: Library track = free, plays the full track; AI-composed = charged.
- [ ] **Captions picker**: Off / Text / Box modes; v2-only styles render (fonts load).

### 6c. AI Film + AI Clip
- [ ] AI Film, no references, 30 s, Dialogue + Natural: exactly 30.0 s, every line audible and in sync, one voice per character, counts kept ("10 skeletons" → ten), 550 credits.
- [ ] AI Film with 2 references (character + place), 60 s Ultra + captions: characters match references, 1080p, captions follow the lines.
- [ ] Make next episode on that film: cast, voices and look carried over.
- [ ] Non-English dialogue (e.g. Tamil): lines spoken in that language.
- [ ] AI Clip: Seedance 2.0 5 s 720p = 360 credits with sound; Kling 2 s with start frame → made at 3 s, trimmed to 2.0 s, 295 credits; Wan 3 1080p; Grok 1 s.
- [ ] Download from Projects saves the file (does not open a player tab).

### 6d. Failures refund
- [ ] A deliberately flagged prompt fails the video with a plain message and returns the credits (check the credit balance and `credit_transactions`).

### 6e. Capacity queue (shadow, then forced)
- [ ] After a few videos, `/capacity` shows `granted` / `released` rising per gate, `inflightUnits` back to 0 when idle, `avgHoldMs` for voice ~20-60 s.
- [ ] Forced queue (quiet hour, ~10 min): in `wrangler.video-workflow.jsonc` set
      `"VIDEO_CAPACITY_MODE": "on"` and `"VIDEO_CAPACITY_VOICE_UNITS": "2"`, redeploy the
      workflow, start 3 Faceless videos together:
  - [ ] Home shows a clock at Voice: "CreatVid is busy right now. Your video is #2 in line for a voice slot …".
  - [ ] Projects tiles show "Queued · #N".
  - [ ] Each starts by itself; all three finish.
  - [ ] Restore `"shadow"` and `"10"`, redeploy the workflow.

---

## Step 7: Watch for 1-2 days (shadow)

- `/capacity`: `wouldWait` per gate (how often a gate was full), `avgHoldMs`, `expired` (should stay ~0).
- Logs: `video_capacity_fail_open` and `video_capacity_bookkeeping_failed` ≈ 0.
- `npm run video:error-report` for failed generations by code.
- PostHog `video_generation_cost` events vs the Replicate / ElevenLabs dashboards.

---

## Step 8: Go live (one switch at a time, a day apart)

1. **Pipeline v2 for everyone:** Cloudflare app var `VIDEO_PIPELINE_V2=on`.
   Then update the public SEO copy that still describes v1:
   `app/components/seo/content/avatar.ts` and `talking-character.ts`
   (quality hints and the `COST_60` figures).
2. **AI modes for everyone:** `VIDEO_AI_MODES=on`.
3. **Queue enforcement:** `"VIDEO_CAPACITY_MODE": "on"` in
   `wrangler.video-workflow.jsonc`, `npm run video-workflow:deploy`.
4. **After the ElevenLabs Pro upgrade:** `"VIDEO_CAPACITY_VOICE_UNITS": "20"`, redeploy the workflow.
   Check the effect first: `npm run video-queue:simulate -- --burst 200 --voice-units 20`.

---

## Rollback

| Problem | Action | Effect |
|---|---|---|
| v2 videos look wrong | `VIDEO_PIPELINE_V2=off` (or `allowlist`) | new videos go v1; running ones finish |
| AI modes misbehave | `VIDEO_AI_MODES=off` | tabs, pages, actions, uploads close; running jobs finish |
| Queue blocks or misbehaves | `"VIDEO_CAPACITY_MODE": "off"`, redeploy workflow | no coordinator calls; waiting videos continue on their next check |
| Workflow deploy broken | redeploy the previous workflow version from the Cloudflare dashboard | executor is backward compatible |
| App deploy broken | revert the merge on `main` | migrations are additive; keep them |

Never drop the new columns while new code runs; they're all nullable and unused by v1.

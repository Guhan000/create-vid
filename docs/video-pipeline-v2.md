# Video pipeline v2: rollout runbook

Quality pipeline, built in phases. Done: Phase 1 (foundation + Remotion polish)
and Phase 2 (natural duration). Everything is behind a per-row `pipeline_version`; v1 output is unchanged.

## Phase 1: what changed (v2 rows only)
- **Paired transitions** (`lib/remotion/presentations.ts`): outgoing and incoming
  scenes move from one shared progress value, centred on the cut. The edit list
  decides *where* (intra-beat shot cuts stay hard cuts); the preset decides *how*.
- **Auto transition** (default) per mode: moving → Whip Slide, full AI → Dreamy
  Zoom, stock → Cinematic Wipe, gameplay → Flash Zoom, UGC → Cross Zoom,
  3D → Ripple Warp. Users can pick any preset or "No transition" in every mode.
- **Frame rate per mode:** 24fps for Full AI / UGC / 3D (Pruna clips are 24fps,
  so no judder), 30fps for Moving / Stock / Gameplay.
- **Retention layer:** hook title card (first ~2.2s, faceless modes, toggle),
  emphasis punch-ins and keyword-highlighted captions from the production plan's
  `beats[].emphasis`, music fade in/out.
- **Sharper output:** gentler still zoom (max 1.10), Lambda `jpegQuality 95`,
  `crf 17`, `x264Preset medium`, `colorSpace bt709`.
- **Cost measurement:** every completed generation stores `provider_cost_usd`
  and sends a `video_generation_cost` PostHog event (`lib/billing/provider-prices.ts`).

Not visible yet: UGC is a single clip and 3D clips carry their own audio, so
they have no transition points until Phase 3 (single take + separate audio).

## Phase 2: natural duration (v2 rows only)
- **The narration sets the length.** 30/60/90 is a target. The finished video
  ends 0.8s after the last spoken word (trailing silence is dropped), anywhere
  inside target ± 7s. The voice, scenes and captions are never sped up or
  slowed down. Credits stay on the selected tier (`duration_seconds`); the
  real length is stored in `video_duration_secs`.
- **Script:** aims at the target but accepts ±6s of speech, ends on a real final
  line, and drops the "non-negotiable runtime" rule (`naturalDuration`). UGC/3D
  keep their per-scene budgets until Phase 3.
- **Narration check** (`reconcileNarrationNaturally`): text inside the window is
  left alone. Otherwise there is one rewrite toward the target, then one
  speed-controlled retake if it is still too long. A short result is accepted;
  a long one is accepted up to 3s past the cap and fails beyond that.
- **Visuals, all modes, no slow-motion:** clips play at 1×. A slightly short clip
  plays at no less than 0.9×, then holds its last frame (rare fallback).
  - Full AI: clips sized to each scene window. Scenes longer than the model's
    10s become 2+ shots (new camera angle, hard cut).
  - Stock: a short clip is followed by up to two more clips.
  - Gameplay: clips of the same game are chained, with a transition at each join, instead of looping.
  - UGC/3D: rendered for their clips' real length.
  - Shot editing tolerates the full window.
  - Music is scored for the natural length plus its fade.
- **Auto length** (default for v2 users, all six modes): on Generate the brief
  is sized. An explicit length like "45 seconds" is used as written, a pasted
  narration is sized by word count, otherwise one small model call decides
  (fallback 60s). A confirm dialog shows the length and credits before
  anything is charged. Stored as `duration_mode = 'auto'`.

## Owner steps (in order)
1. **Migrations** (SQL editor, dev first, then prod before merging):
   `supabase/migrations/20261101120000_pipeline_v2_foundation.sql`, then
   `supabase/migrations/20261101130000_duration_mode.sql`.
2. **Remotion site** (the composition changed): `npm run remotion:lambda:deploy-site`.
3. **Env** (Cloudflare app + video workflow + executor; `.env.local` for dev):
   - `VIDEO_PIPELINE_V2=allowlist` and `VIDEO_PIPELINE_V2_USER_IDS=<your user id>`
     (later `on` for everyone). Run `npm run check:video-quality-env`.
   - Optional sharper FLUX 2 images: `VIDEO_FLUX2_RESOLUTION` = the exact
     2-megapixel value from the flux-2-pro/max **API tab** on Replicate (for
     example `2 MP`). A wrong value fails image generation, so copy it exactly.
     It applies to every row, and adds about $0.015 per Pro image.
4. **Transition sounds (optional):**
   `ELEVENLABS_API_KEY=... node scripts/generate-transition-sfx.mjs`, listen to
   the files, upload them with the printed `wrangler r2 object put` commands,
   then set `VIDEO_TRANSITION_SFX_ENABLED=true`. Leave it unset until every
   file is uploaded: a missing file fails the render.

## Verify
- `npm run test:pipeline-v2` (unit), `npm run test:video-render` (real Chromium:
  24fps paired whip-slide and hook card), plus the existing suites.
- `npm run test:pipeline-v2` also runs `tests/video-script/natural-duration.test.mjs`.
- Live (allowlisted account): generate one video per mode and check that the
  transitions are visible, the hook card shows, the captions highlight
  keywords, the Full AI / UGC renders are 24fps, and `provider_cost_usd` is set.
- Phase 2 checks: the length lands within target ± 7s and ends on a complete
  line, there is no slow-motion or frozen clip, long Full AI scenes cut to a
  second angle, gameplay over 30s changes clip instead of looping, and Auto
  length shows its confirm dialog before charging.

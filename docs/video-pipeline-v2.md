# Video pipeline v2: rollout runbook

Quality pipeline, built in phases (plan: Phase 1 foundation + Remotion polish
is done). Everything is behind a per-row `pipeline_version`; v1 output is unchanged.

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

## Owner steps (in order)
1. **Migration** (SQL editor, dev first, then prod before merging):
   `supabase/migrations/20261101120000_pipeline_v2_foundation.sql`.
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
- Live (allowlisted account): generate one video per mode and check that the
  transitions are visible, the hook card shows, the captions highlight
  keywords, the Full AI / UGC renders are 24fps, and `provider_cost_usd` is set.

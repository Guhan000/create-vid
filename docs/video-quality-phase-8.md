# Phase 8 — QA implementation and complete rollout checklist

Status: backend QA implementation; no QA review UI, billing-price, deployment or secret changes. The faceless Create form now has narration-language and generated-music-direction controls; see [user controls](video-quality-user-controls.md). Automated reports are evidence, not a guarantee of artistic quality. **Do not enable everything on public traffic at once.** This document consolidates configuration for phases 0–8 and supersedes older rollout instructions where they differ.

## What runs now

Both Inngest and the Cloudflare executor reuse the same barriers:

1. Before persisted script advances to synthesis: structural narration/scene consistency and an optional strict-schema semantic review (language, hook, repeated ideas, complete sentences and narration/visual-brief contradictions). Facts are explicitly unverified without independent sources. No script rewrite or extra candidate generation is performed by this gate.
2. Before Lambda submission: persisted asset identity, missing audio, transcript language, script/transcript/caption consistency, timestamp order, duration, gaps, scene coverage/pacing, duplicate stock IDs, existing visual reviews, music ducking (only meaningful with `VIDEO_MUSIC_DUCKING_ENABLED=true`; enforcing it with ducking off rejects every video with music) and measured voice mastering. Optional native inspection adds actual waveform silence/true peak, decoded video dimensions and eight-frame visual review. These checks run on the exact submitted props.
3. Before completion: nonempty HTTPS output and encoded final-mix loudness/peak evidence. A rejection is saved before throwing; the job is not marked completed. Final perceptual review remains explicitly unverified.

Reports live in `script_quality_report`, `pre_render_quality_report`, `final_quality_report`. Existing `readScriptPlan()` exposes them only to the authenticated owner. Video frame-review results reuse the existing owner-scoped `video_asset_reviews` table. Reports store hashes, check results, timestamps and script-review model/token usage; frame images are temporary, not stored in JSON columns. No new dashboard screen is added.

The OpenAI Docs guidance shaped strict structured review responses, refusal handling and local validation. Supabase guidance shaped additive nullable columns and owner-scoped reads without changing existing RLS.

### Mode semantics

| Setting | Behavior |
| --- | --- |
| `off` | No added gate DB/provider calls. Existing generation behavior remains. |
| `shadow` | Run checks and save reports, but do not reject content based on results. DB/configuration failures still fail rather than lose evidence. |
| `enforce` | Stop on failed checks. No automatic paid replacement. |
| `VIDEO_QA_REQUIRE_COMPLETE=true` | In enforce mode, also stop on unverified coverage. Facts/native listening/final perceptual evidence cannot currently be auto-certified, so strict jobs will stop for review. There is no approval-bypass UI/API. |

`needs_review` is never the same as `passed`, even if non-strict enforcement permits completion. Existing `VIDEO_VISUAL_QA_ENABLED` image rejection/replacement behavior is independent: Phase 8 shadow mode does **not** disable that earlier gate.

### Limits you must understand

- Semantic language/hook checks are model judgments, not objective guarantees. The reviewer does not browse or verify facts. Independently source factual/medical/legal/financial content before publishing.
- Pronunciation, accent, acoustic speaker identity, music masking/vocal leakage and click-free beginning/end still need native listening. Transcription cannot prove these. Reports retain explicit unverified checks.
- A detected waveform gap is silence below -45 dB for at least 0.5s; >3s is flagged. Intentional dramatic pauses can be false positives. Transcript gaps are a separate heuristic.
- Eight sampled video frames cannot prove every motion frame is clean. The visual judge covers anatomy, identity, artifacts/text/watermarks, safe crop, relevance and sampled temporal consistency. Native inspection also measures still-image dimensions and decodes one review frame; a still cannot establish motion quality. Measured source short edge must be at least 720px.
- Default pre-render media budget: 12 scene positions, configurable 1–40. Uninspected scenes remain unverified, not passed. Native inspection is sequential to match one active job per media-service instance; benchmark worst-case endpoint duration/capacity before increasing the budget.
- Script reports are reused only for the same input/policy/model fingerprint. Video reviews are cached per generation, URL, brief, reference and model. Source URLs must be immutable. Failed cached reports require a corrected/new generation; do not edit audit JSON to force approval. Drain jobs before configuration changes—this is not a new whole-job rollout snapshot mechanism.
- Rendered faceless paths are in scope. Presenter/avatar/gameplay families retain their prior behavior. Exact alignment and voice-library rollback controls are shared primitives, so test their affected consumers too.

## 1. Database: apply before deploying the backend

Apply only pending migrations, in order, through your normal Supabase process:

```text
20261015120000_add_script_planning.sql
20261015130000_add_audio_timeline.sql
20261016120000_add_visual_anchor.sql
20261016140000_complete_video_quality_pipeline.sql
20261016160000_add_audio_production_metadata.sql
20261017100000_add_measured_audio_mastering.sql
20261018100000_add_pipeline_quality_reports.sql   <-- new for Phase 8
20261018110000_add_music_direction_settings.sql     <-- per-video music direction validation
```

Existing rows remain nullable/backward-compatible. Keep additive columns on rollback. Do not drop them while the updated backend is running. Confirm owner access and cross-user denial for generation reports and asset reviews.

## 2. Application/backend environment

These belong on the app hosting Inngest and `/api/internal/video-workflow/step`, **not** on the browser or Remotion site. Keep existing working values when deploying; the block below is a conservative baseline, not an instruction to overwrite an already tested rollout.

```dotenv
# Explicit model choices (existing account access still required)
OPENAI_VIDEO_SCRIPT_MODEL=gpt-6-luna
OPENAI_SHOT_PLANNER_MODEL=gpt-6-luna
OPENAI_VOICE_DIRECTOR_MODEL=gpt-6-luna
OPENAI_VISUAL_QA_MODEL=gpt-6-luna
OPENAI_SCRIPT_QA_MODEL=gpt-6-luna

# Script parity rollout; drain/finish parity before creative editing
VIDEO_SCRIPT_ROLLOUT_ENABLED=false
VIDEO_SCRIPT_CANARY_PERCENT=0
VIDEO_SCRIPT_SHADOW_PERCENT=0
OPENAI_SCRIPT_CONTROL_MODEL=gpt-4.1-mini
VIDEO_SCRIPT_PLANNING_ENABLED=false
VIDEO_SHOT_EDITING_ENABLED=false

# Existing alignment stays enabled when unset; explicit rollback is false
VIDEO_EXACT_ALIGNMENT_ENABLED=true
VIDEO_DIRECTED_STILL_MOTION_ENABLED=false
VIDEO_FLUX3_PREMIUM_ENABLED=false
VIDEO_FLUX3_CONTINUITY_ENABLED=false
VIDEO_PVIDEO2_ENABLED=false
VIDEO_PVIDEO2_PROFILE=final
VIDEO_PVIDEO2_END_FRAME_ENABLED=false
VIDEO_VISUAL_QA_ENABLED=false

# Voice / captions; retain defaults until individual A/B approval
VIDEO_STORY_VOICE_ENABLED=false
ELEVENLABS_NARRATION_MODEL=eleven_v3
ELEVENLABS_PREVIEW_MODEL=eleven_turbo_v2_5
ELEVENLABS_TIMED_MODEL=eleven_turbo_v2_5
VIDEO_MULTILINGUAL_CAPTIONS_ENABLED=false

# Music / mastering
VIDEO_STORY_MUSIC_ENABLED=false
ELEVENLABS_MUSIC_MODEL=music_v1
VIDEO_MUSIC_DUCKING_ENABLED=false
VIDEO_AUDIO_MASTERING_ENABLED=false

# New Phase 8 switches: initially off; then shadow in staging
VIDEO_QA_SCRIPT_MODE=off
VIDEO_QA_PRE_RENDER_MODE=off
VIDEO_QA_FINAL_MODE=off
VIDEO_QA_REQUIRE_COMPLETE=false
VIDEO_QA_MEDIA_INSPECTION_ENABLED=false
VIDEO_QA_MAX_MEDIA_ASSETS=12

# Required only when mastering or native inspection is enabled
AUDIO_MASTERING_URL=https://YOUR_PRIVATE_MEDIA_SERVICE_HOST
AUDIO_MASTERING_TOKEN=YOUR_RANDOM_SHARED_SECRET_AT_LEAST_32_CHARACTERS
```

The multilingual-caption flag still controls the legacy opt-in path, but selected non-English locales now carry locale-aware caption props across the six video modes. This does not prove native-language output quality; review deployed samples before making quality claims.

Supported ElevenLabs candidates: narration `eleven_v4` or `eleven_multilingual_v2`, preview/timed `eleven_flash_v2_5`, music `music_v2_5`. These are adapter choices, not promises of account entitlement. Hebrew previews use v3; v2/v2.5 coverage is not equivalent to expressive models. Test names, phone numbers, prices, code-switching and native accents.

Voice catalog discovery now lists all voices accessible to the connected ElevenLabs account and ranks native-language matches first; the old `VIDEO_EXPANDED_VOICE_LIBRARY_ENABLED` gate is retired. `VIDEO_EXACT_ALIGNMENT_ENABLED=false` restores estimated allocation, labelled `disabled`; turn shot editing off first because it requires matched boundaries.

Workload-specific OpenAI model overrides win over legacy `OPENAI_SCRIPT_MODEL`. Changing only the legacy variable does not roll back explicit overrides. Do not rely on an old control model after its provider retirement; confirm access/date with the provider before running parity.

Optional retained settings:

```dotenv
ELEVENLABS_RECOMMENDED_VOICE_IDS=APPROVED_VOICE_ID_ONE,APPROVED_VOICE_ID_TWO
ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON={"ta-IN":[{"pronunciationDictionaryId":"APPROVED_DICT","versionId":"APPROVED_VERSION"}]}
VIDEO_MUSIC_PALETTE_JSON={"mood":"hopeful","genre":"ambient acoustic","energy":"low","instruments":["piano","soft strings"],"percussion":"light","brightness":"neutral","bpmRange":[80,95],"narrativeUseCase":"documentary","presentation":"cinematic","loopable":true}
```

Leave optional palette/dictionary/recommended-ID variables unset until approved values exist. Do not copy placeholder IDs. Culture is explicit, not inferred from language. Music presets/previews remain the existing catalog; generated compositions use ElevenLabs. `MUSIC_LIBRARY_BASE_URL` (or the existing R2 public base fallback) still serves library preview assets. Per-video music direction overrides the operator palette where provided; no new preview tracks were added.

Existing infrastructure secrets remain necessary and unchanged: OpenAI, ElevenLabs, Replicate, Supabase server/auth configuration, R2, stock provider keys, AWS/Remotion credentials and Inngest/Cloudflare executor authentication. Preserve your existing values. No new third-party provider key is introduced. Public-tool model overrides (`OPENAI_SHORTS_SCRIPT_MODEL`, `OPENAI_HOOKS_MODEL`, `OPENAI_TITLES_MODEL`, `OPENAI_CHANNEL_IDEAS_MODEL`) remain independent.

### Validate without exposing secrets

With variables injected by your normal environment:

```sh
npm run check:video-quality-env
```

For a local env file using Node 22:

```sh
node --env-file=.env.local scripts/check-video-quality-env.mjs
```

This prints only errors/warnings, not secret values. It checks types, supported adapter values and dependency combinations; it cannot verify credentials, model access, service deployment or real costs. The normal npm command does not automatically load `.env.local`.

## 3. Media-processing service

Deploy/rebuild the existing `services/audio-mastering/Dockerfile` service. Phase 8 adds authenticated `POST /inspect` alongside mastering. Set:

```dotenv
PORT=8080
AUDIO_MASTERING_TOKEN=SAME_RANDOM_SECRET_AS_BACKEND
AUDIO_MASTERING_SOURCE_HOSTS=EXACT_R2_MEDIA_HOST,EXACT_REMOTION_OUTPUT_HOST
AUDIO_MASTERING_FFMPEG=ffmpeg
AUDIO_MASTERING_FFPROBE=ffprobe
R2_ACCOUNT_ID=EXISTING_ACCOUNT
R2_ACCESS_KEY_ID=BUCKET_SCOPED_KEY
R2_SECRET_ACCESS_KEY=BUCKET_SCOPED_SECRET
R2_BUCKET_NAME=EXISTING_BUCKET
R2_PUBLIC_BASE_URL=https://EXISTING_MEDIA_HOST
```

Use the [media service deployment guide](audio-mastering.md) for TLS ingress, strong token, resource limits, restricted egress, exact owned source hosts and bucket-scoped credentials. Do not expose port 8080 publicly. The app URL must be a root HTTPS origin, without path/query/credentials. Source redirects, credentials and IP literals are rejected. Include the actual hosts of **persisted** scene videos, voice MP3s and Lambda output; do not whitelist arbitrary user URLs.

Native inspection can be enabled independently of mastering, but needs the same deployed service. `/ready` checks FFmpeg/idle capacity, not ffprobe, R2 credentials or end-to-end inspection. Verify a real private `/inspect` request too. Service input limits: audio 32 MiB/video 256 MiB, bounded decoding, one active job per instance; concurrent work returns 429. Inspection sequence deadline 150s plus bounded download; app request deadline 240s. A 300s ingress limit covers a single service request, not necessarily an entire multi-scene preflight backend step. Measure the latter against your backend/workflow hosting limits.

No Docker deployment was performed here. Local FFmpeg/Chromium tests do not establish production-container compatibility, capacity or ingress behavior.

Still-image inspection also uses the 32 MiB input limit. Include the exact persisted image host in the source allowlist. Still images use a synthetic one-second inspection duration solely for the shared response contract; only decoded dimensions/frame content are used for their quality checks.

## 4. Deploy in this order

1. Drain in-flight generations and back up configuration. Apply pending migrations.
2. Deploy the backend with QA off; preserve the executor URL/shared secret. If earlier workflow edits were never deployed, deploy that Worker version too. Phase 8 itself adds no Worker binding/secret or request-contract change.
3. Redeploy the Remotion site if phases 3–7 render changes are not deployed; verify `REMOTION_SERVE_URL` points at it. Phase 8 itself changes no React composition/theme.
4. Deploy/rebuild the media service with ffprobe and verify authenticated health/inspection/storage. Keep public activation off.
5. Enable QA modes as `shadow` on private staging generations. Enable native inspection only after the service works. For video visual judging, also enable the existing visual-QA flag. This adds paid OpenAI review calls; record their cost.
6. Evaluate each model/feature independently, then promote script/pre-render/final gates to `enforce` one at a time after checking false positives. With `REQUIRE_COMPLETE=false`, unverified reports still require your manual publication review. Strict coverage is a stop-for-review policy, not a bypass mechanism.
7. Public rollout only after quality, cost, latency, capacity and native-language sign-off. Shadow mode still costs money; no live provider calls were purchased during implementation.

## 5. What you must test

- Generate 30/60/90s faceless moving/full-AI/stock examples, supported aspects, music on/off and captions on/off. Compare the unchanged baseline with one flag at a time.
- For each launch locale (English, Tamil, Hindi, Spanish, French, Japanese, Chinese, Arabic, Hebrew), have a native speaker review pronunciation, accent, identity, timing, punctuation and glyph rendering. Test actual account voices/dictionaries, not only preview metadata.
- Check sampled visual reports for hands/faces, identity, crop, watermarks/text, relevance, motion, measured source resolution and duplicate stock; then watch the whole video for defects between samples.
- Listen for masking, clicks/abrupt cuts, vocal leakage, gaps, silence, looping seams and bass-heavy beds. Verify voice -16 LUFS, music assets -20 LUFS, final -14 LUFS (±1 LU) and ≤-1 dBTP with mastered outputs. Intentional pauses can require editorial review rather than a threshold workaround.
- Deliberately test missing assets/audio, wrong locale, transcript mismatch, duplicate stock, rejected/refused reviewer responses, media-service timeout/429, invalid secrets and storage denial. Shadow should save failures; enforce should stop before rendering/completion as appropriate. No auto-regeneration should occur from Phase 8 rejection.
- Test retry caching and rollback on **new** jobs; report hashes must change when script/asset/props/model/policy changes. Read reports as the owner and verify another user cannot access them.
- Verify measured total cost (including review/retries/mastering infrastructure), failure/retry rate, p95 latency and credit margins. Billing prices were not changed.

Offline commands:

```sh
npm run test:video-qa
npm run test:audio-mastering
npm run test:video-audio
npm run test:video-script
npm run test:video-timing
npm run test:video-visuals
npm run test:video-quality
npm run test:video-render
npm run test:billing
npx tsc --noEmit
```

Use `eval:video-quality` and `eval:video-audio` with actual paired benchmark records, as documented in [the earlier rollout guide](video-quality-rollout.md) and [audio evidence guide](audio-mastering.md). Missing review/cost evidence must remain missing, never replaced with fabricated scores or zero cost.

## Rollback

Drain jobs first. Set all three new QA modes to `off` and native inspection to `false`; this removes the new gates without changing renderer/UI code. Roll back individual features using their independent flags/model overrides above. Disable shot editing before estimated alignment; disable continuity/ending-frame conditioning with the corresponding visual path. Keep the schema and deployed compatible renderer. Existing completed assets and reports remain history; never rewrite them to claim an earlier failure passed.

## Reference

### Local verification (2026-10-18)

TypeScript, scoped ESLint, environment validation, QA/mastering/audio tests, script/timing/visual/quality suites and billing regressions were exercised. Real Chromium/FFmpeg tests verify existing cuts/holds/ducking, encoded mastering, measured video/image dimensions and eight-video/one-image frame extraction; a real WAV test verifies a four-second silent gap is detected. The Node media-service bundle builds locally. No paid reviews, deployments, production-container build or remote migrations were run.

Two combined runs encountered native process crashes during PGlite database tests (illegal instruction/segmentation fault), not failed assertions. The script suite passed on rerun; alignment passed when run with `node --no-wasm-tier-up tests/video-script/alignment.test.mjs`. The remaining regression suites passed. Keep this runtime caveat in mind if your local Node/PGlite combination reproduces it; it is not evidence that live infrastructure has been validated.

### API documentation

[Official OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat) documents strict schemas and refusal handling. The application still validates every response locally and does not interpret schema conformity as factual correctness.

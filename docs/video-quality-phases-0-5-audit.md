# Phase 0–5 completion audit

Audit date: 2026-10-16. Scope: existing faceless pipeline, both Inngest and Cloudflare Workflow orchestration, persisted contracts, rendering and evaluation. No UI/theme changes, production deployment, remote migration or paid provider evaluation was performed.

## Verdict

The required **opt-in implementation paths** are present and pass offline verification. Phase 6 development can proceed. This is **not** a production quality/cost sign-off: live model access, perceptual quality, native-language narration and usable-seconds-per-cost must still be evaluated in staging. There is no claim that a new model wins simply because its adapter or mocked tests pass.

| Phase | Implemented evidence | Live acceptance still required |
| --- | --- | --- |
| 0: baseline | 15 fixed briefs, seven languages, all modes/durations/aspects, missing genres and difficult names/numbers/dates added. Rubric and complete-report benchmark gate. | Produce and score matched baseline/candidate runs; record billed costs including failed attempts. |
| 1: model migration | Independent workload configuration, strict main-script output contract, persisted deterministic canary/shadow assignment, identical initial parity prompts, primary/shadow validity and usage observations, rollback model overrides. | Model/account compatibility, script parity, latency and total billed cost. |
| 2: script planning | Backward-readable v1 and complete v2 schema: pause-before/after, subject/location change, motion intensity, normalized focal point, estimated start/end, bilingual stock queries. Native narration remains unchanged while shots expand separately. | Locale idioms, pronunciation and factual/creative quality. Full voice tuning is phase 6. |
| 3: timing/editing | Shared durable edit barrier after transcription; distinct shot assets; actual EDL consumed by renderer; word-safe cut selection and pacing; natural narration runtime; measured video duration; trim/short hold/bounded replacement; per-cut transition grammar. | Speech timestamp accuracy, achievable edit plans and meaningful visual/action pacing on real outputs. |
| 4: stills/continuity | Single directed motion, planned/model-observed focal point, Flux 3 reference path, durable scene-one anchor, model-based approval and subsequent reference comparisons, immutable review evidence and one replacement on rejection. | Recurring identities/products must remain recognizable across complete videos. Reviewers are fallible. |
| 5: video rollout | P-Video 2 final/preview profiles, structured prompts and optional ending anchors; unchanged avatar routing; legacy rollback; measured clip fitting/replacement; automatic sampled-frame evaluation and full-video benchmark gate. | Motion/identity/artifact review at native resolution and cost per usable second versus the control. |

## Code paths checked

- Script/rollout: `lib/video-script/{model-config,rollout,production-plan,plan-script,generate-script-pack}.ts`, `lib/video-generations/generate-script.ts`.
- Editing: `lib/remotion/{narration-alignment,audio-timeline,edit-decisions,build-input-props}.ts`, `lib/video-generations/prepare-edit.ts`, `remotion/{MainVideo,Scene}.tsx`.
- Assets/QA: `lib/scene-images/{visual-anchor,persist-scene-image}.ts`, `lib/scene-videos/persist-scene-video.ts`, `lib/stock-video/{query,persist-stock-video}.ts`, `lib/video-quality/*`.
- Both orchestrators: `inngest/generateVideo.ts`, `workers/video-generation-workflow.ts`, `app/api/internal/video-workflow/step/route.ts`, shared executor request types.
- Persistence: incremental migrations, typed generation/review contracts, atomic scene/edit-list write, authenticated planning/review reads, RLS and cascade ownership behavior.
- Evaluation: script/visual runners, eight-frame decoding/review, complete paired benchmark gate. Missing costs/reviews/coverage are not counted as passing.

## Verification results

- `npm run test:video-script`: 23 passing contracts, including persisted rollout assignment, primary failure recording and shadow-failure isolation.
- `npm run test:video-timing`: 21 passing alignment/frame tests, including multilingual boundaries and unchanged legacy presenter behavior.
- `npm run test:video-visuals`: 21 passing contracts, including continuity concurrency, approved anchors, immutable rejection evidence, bounded image/video replacement and explicit presenter exclusion.
- `npm run test:video-quality`: 16 passing tests, including real in-memory PostgreSQL migrations/RLS, v2 validation, edit persistence/reuse, natural narration timing, clipping policies and fail-closed benchmark evidence.
- `npm run test:video-render`: real Chromium/Remotion/FFmpeg render passed with synthetic media: directed stills, dissolve, hard cut, byte-identical held frames, 3.2-second output and eight-frame extraction. The sandbox initially blocked local network-interface access; the local-only test passed with approved execution outside that restriction.
- `npm run test:billing`: all 72 existing scenarios passed, including the full migration chain. This tests billing compatibility, **not profitability of new model/shot counts**.
- TypeScript (`--noEmit --incremental false`), targeted ESLint and `git diff --check`: passed.
- Evaluation inventory commands: passed without provider calls.

## Safety and behavior boundaries

1. New flags default off. Legacy generations keep their rendering behavior. No paid fallback changes model or bypasses provider safety rejection.
2. Parity migration and creative editing are separate stages. Their conflicting flag combination is rejected before model calls. Editing without planning is also rejected early.
3. Editing fails before visual generation if transcript alignment or meaningful pacing is infeasible. It never presents proportional fallback timing as an exact edit.
4. Visual rejections get one replacement, then a permanent quality failure. The rejected candidate's immutable URL/report remains available to its owner. Undersized generated clips similarly get one replacement, not extreme speed changes.
5. Editor playback stays 0.95–1x, with <=0.4s frozen tails. The original plan's emergency 0.9–1.1x allowance is not needed; the implementation is deliberately stricter.
6. Image quality gating is in the faceless production path when enabled. Video perceptual QA is automated in the evaluation runner, using sampled frames; it is not an every-frame runtime clip filter or proof of audio/lip-sync quality.
7. Transition percentages are editorial targets rounded to whole cuts; accents require a motivated reveal. No arbitrary accent is added just to hit a percentage. Match cuts are instantaneous; dissolves/accents use 6/4 frames.
8. Overlay preference is represented as a visual insert within the selected mode, not a new text-overlay generator. True depth-separated parallax, hero multi-candidate ranking, previous-ending-frame extraction and master-clip splitting remain optional strategies, not claimed implementations.
9. Existing billing prices were not changed. Increased shot counts, QA and replacement calls must be included in the production cost review.

## User handoff

Follow [the combined rollout checklist](video-quality-rollout.md): apply unapplied migrations, configure backend flags/workload models, deploy backend + Workflow Worker + Remotion site together after jobs drain, then evaluate new staging generations. Keep public production flags off until real quality/cost evidence passes. The new migration is `20261016140000_complete_video_quality_pipeline.sql`; do not skip the earlier three.

OpenAI request handling retains strict schemas and checks incomplete/refused responses, following [Structured Outputs guidance](https://developers.openai.com/api/docs/guides/structured-outputs). Cloudflare changes keep paid work inside awaited durable steps, following [Workflow execution rules](https://developers.cloudflare.com/workflows/build/rules-of-workflows/). React/Supabase skill guidance informed additive render props, stable rendering, atomic persistence and owner-scoped reads; no UI redesign was introduced.

**Handoff: thumbs-up for phase 6 development, conditional on retaining the staging/production gates above.**

# Combined video-quality rollout — phases 0–5

The consolidated current environment/deployment checklist is now [Phase 8 rollout guide](video-quality-phase-8.md). This document retains the earlier implementation details and benchmark instructions.

This is the cumulative checklist for the implemented phase 0–5 paths. **Code readiness is not a production quality/cost approval.** Keep new paths disabled in production until staging evaluation passes. No deployment, paid model call, secret update, or remote migration was performed during implementation. A local synthetic Remotion render was tested.

## Required from you when ready

### 1. Apply migrations before deploying code

Apply through your normal Supabase migration workflow, in order:

1. `20261015120000_add_script_planning.sql` — narration locale, script model and optional production plan.
2. `20261015130000_add_audio_timeline.sql` — optional versioned timing metadata.
3. `20261016120000_add_visual_anchor.sql` — durable scene-one image reference for opt-in continuity.
4. `20261016140000_complete_video_quality_pipeline.sql` — v2 plan compatibility, durable edit lists, script rollout assignment/results, approved anchors and owner-scoped asset reviews.

Existing rows get English/null defaults; no historical media is regenerated. The new schema retains existing ownership/RLS. Keep the additive columns if rolling the application back. Do not manually reapply a migration already recorded as applied.

### 2. Backend environment variables

Set these on the application backend hosting the internal workflow executor and Inngest handlers, not on the Remotion site:

```dotenv
OPENAI_VIDEO_SCRIPT_MODEL=gpt-6-luna
OPENAI_SHOT_PLANNER_MODEL=gpt-6-luna
OPENAI_VOICE_DIRECTOR_MODEL=gpt-6-luna
VIDEO_SCRIPT_PLANNING_ENABLED=true
```

Use `VIDEO_SCRIPT_PLANNING_ENABLED=false` until you are ready to test story/shot planning. Enabling it adds the outline and shot-planning calls. Failed planning preserves the legacy flow only when shot editing is off; editing requires a valid plan and will fail closed before creating visuals.

New completion flags (all default off):

```dotenv
VIDEO_SHOT_EDITING_ENABLED=false
VIDEO_VISUAL_QA_ENABLED=false
OPENAI_VISUAL_QA_MODEL=gpt-6-luna
VIDEO_SCRIPT_ROLLOUT_ENABLED=false
VIDEO_SCRIPT_CANARY_PERCENT=0
VIDEO_SCRIPT_SHADOW_PERCENT=0
OPENAI_SCRIPT_CONTROL_MODEL=gpt-4.1-mini
```

Stage model parity first: set rollout on, canary 0 and shadow 5, then progress through visible canary 10/25/50/100 after evaluation, keeping their sum <=100. Assignments are deterministic and persisted per generation; changing env cannot switch a resumed job's model. Shadow failure never replaces or invalidates a successful primary script. This stage intentionally disables the creative outline/shot redesign so both models get identical initial prompts. **Do not combine parity rollout with shot editing.** After parity, drain jobs, disable rollout, enable planning and then enable shot editing on new staging generations. Existing rollout jobs retain their assignment.

Visual QA uses the existing OpenAI key. Enable it before creating continuity anchors to obtain model-approved anchors; do not promote an old pending anchor by changing a flag mid-job. No review UI is added. QA rejects scores below 4/5, permits one replacement image, records both candidates, and then stops on persistent rejection. Provider failures do not trigger a different-model bypass.

Existing `OPENAI_API_KEY` and other provider/storage credentials remain unchanged. An existing `OPENAI_SCRIPT_MODEL` is still the fallback for workloads without their own override. To migrate the public tools too, configure these after their live checks:

```dotenv
OPENAI_SHORTS_SCRIPT_MODEL=gpt-6-luna
OPENAI_HOOKS_MODEL=gpt-6-luna
OPENAI_TITLES_MODEL=gpt-6-luna
OPENAI_CHANNEL_IDEAS_MODEL=gpt-6-luna
```

Phase 4–5 candidate flags (set on the same backend; all default off):

```dotenv
VIDEO_DIRECTED_STILL_MOTION_ENABLED=false
VIDEO_FLUX3_PREMIUM_ENABLED=false
VIDEO_FLUX3_CONTINUITY_ENABLED=false
VIDEO_PVIDEO2_ENABLED=false
VIDEO_PVIDEO2_PROFILE=final
VIDEO_PVIDEO2_END_FRAME_ENABLED=false
```

Enable individually in staging when ready. `VIDEO_FLUX3_PREMIUM_ENABLED=true` replaces only implicit ultra-high image routing; Schnell and standard Pro stay unchanged. Continuity takes precedence and uses Flux 3 for faceless moving/full-AI scenes, with a reusable reference for the recurring subject. Explicit talking-character models are unaffected. `VIDEO_PVIDEO2_PROFILE=preview` requests 720p draft clips; `final` requests 1080p/24fps, non-draft clips regardless of the old Full AI resolution tier. Do not use preview on production traffic. `VIDEO_PVIDEO2_END_FRAME_ENABLED=true` optionally uses the next persisted scene image as the controlled ending; leave off for unrelated subjects/locations.

New generations now analyze whether input is a story, direct brief, or supplied narration before script generation. Narrated jobs measure the actual transcript before visuals and may make one minimal script/TTS revision; invalid timing fails before image or video purchase. This adds an OpenAI analysis call to every new job and may add a revision call plus ElevenLabs synthesis/transcription. Deploy the app executor and Workflow Worker together. For stronger continuity, enable `VIDEO_SCRIPT_PLANNING_ENABLED`, `VIDEO_SHOT_EDITING_ENABLED`, `VIDEO_FLUX3_CONTINUITY_ENABLED`, and `VIDEO_VISUAL_QA_ENABLED` in staging first, then inspect 30/60/90-second samples and costs. Connected edited shots can use the canonical anchor plus the previous approved image; unrelated opening shots get a separate subject anchor and do not inherit that subject. End-frame conditioning is used only for connected planned shots. Do not flip flags while jobs are running.

These paths reuse `REPLICATE_API_TOKEN`; no new provider key is needed. Confirm access to the exact candidate model IDs in staging. Do not flip flags while jobs are running: model/continuity choices are evaluated by backend steps rather than snapshotted at job creation. New candidate prices are **not** included in existing credit/unit-economics assumptions; measure actual cost before production promotion. Credit prices were intentionally not changed.

If neither a workload override nor the legacy override exists, the code defaults to Luna. A workload-specific override takes precedence over `OPENAI_SCRIPT_MODEL`, including during rollback.

### 3. Deploy the consumers of the shared timing code together

- Deploy the application backend (including Inngest and the internal executor).
- Redeploy the video-generation Cloudflare Workflow Worker through your existing deployment process. It now calls the shared `prepare_edit` barrier and forwards edit lists and measured clip budgets. No additional Worker secret is needed; flags belong on the backend executor.
- **Redeploy the Remotion site** for the edit-list renderer, per-cut transitions and frame holds as well as directed motion. Use `npm run remotion:lambda:deploy-site` and confirm the serve URL points to the new bundle. No Lambda function redeploy is required solely for these changes.

Prefer a coordinated rollout after in-flight jobs drain; old workflow checkpoints can retain previously generated clip durations. Retry any failed staging generation as a new generation rather than mutating existing history.

## What phase 3 implements

- Monotonic text matching against existing transcript word timestamps replaces proportional-only scene allocation. Normalization handles case, punctuation, apostrophes and multilingual token boundaries.
- Exact-token matching tolerates limited internal STT insertions/omissions. Global and per-segment coverage gates plus boundary-token checks prevent low-confidence matches being labelled precise.
- Missing, unordered, overlapping or out-of-range timestamps trigger estimated timing. Estimates snap to distinct word starts where possible; if there are too few usable words, they use contiguous duration-weighted windows. Such estimates can still cut within speech and require review.
- Repeated phrases are matched in sequence. CJK tokenization differences are handled without inventing timestamps inside a provider's merged word. Matching uses a bounded dynamic-programming table; unusually large inputs fall back safely.
- First/last scene windows include leading silence and the final audio tail. All rendered frame windows are quantized once and share boundaries, with at least one frame per rendered scene.
- Phase-2 shot anchors are resolved into a separate source-audio timeline. The source outline/narration and anchor validity are rechecked. Shot alignment is marked matched only when consistent with matched parent-scene boundaries.
- Faceless transcript persistence writes the transcript and `audio_timeline` together. The authenticated `readScriptPlan()` read includes the timeline. New script persistence clears stale timing metadata.

`audio_timeline` is version 1 with `timebase=source_audio_seconds`. Scene/shot results include method, coverage, fallback reason, source duration and contiguous windows. This is **text matching against STT timestamps**, not a new acoustic forced-alignment provider. It cannot guarantee exact timing when the transcription or timestamps are wrong.

With `VIDEO_SHOT_EDITING_ENABLED=true`, both engines now expand the approved plan into distinct shot assets after transcription, atomically persist the edit list and scene placeholders, and render those shots. Legacy 5/6/9 assets remain unchanged when editing is off. The editor rejects estimated/ambiguous alignment and runtime deviations over 15% (at least 3 seconds), rather than forcing cuts or stretching narration. A bounded search chooses phrase anchors, sentence endings, measured pauses, script emphasis and explicitly transcribed breaths. Frame boundaries must fit between words. Hook shots use 0.8–2s; ordinary shots 2.5–4s; reveal/emotional shots can reach 6s. Infeasible plans stop with a diagnostic before visual generation.

On the shot-edited path, narration plays at 1x and captions use the same unscaled timebase. Outside that path the renderer may retime narration to the selected duration (bounded to about ±8% by narration reconciliation for faceless voiceovers). Generated-video durations are read from MP4 video-track metadata. Clips are trimmed at 1x, slowed no further than 0.95x when needed, or held for at most 0.4s. A successfully generated undersized clip gets one bounded replacement; a second failure stops. Stock search rejects clips shorter than the required edit. Incoming transition handles are included in clip budgets. No emergency stretching is necessary. Per-cut grammar targets roughly 15% dissolves/match cuts and up to 7% motivated reveal accents, with hard cuts dominant; integer rounding and editorial intent affect small samples. Dissolves are 6 frames and accents 4; match cuts are instantaneous. The outgoing image remains opaque underneath a dissolve, preventing double-fade black dips. Presenter/gameplay timing is not moved onto this path.

## Validation before production

Offline checks:

```sh
npm run test:video-script
npm run test:video-timing
npm run test:video-visuals
npm run test:video-quality
npm run test:video-render
npm run test:billing
npx tsc --noEmit --incremental false
```

Use the evaluation commands and human quality rubric in `docs/video-quality-phases-0-2.md`. When ready, render representative moving/full-AI/stock samples for 30/60/90 seconds, compare scene starts with spoken phrases and caption highlights, review silence/tails, and inspect timeline fallback reasons. Also check one avatar/talking-character/gameplay sample to confirm their timing policies remain intact. Verify non-English voice compatibility and caption fonts separately; phase 2's language support is still a backend script foundation, not complete multilingual audio delivery.

Rollback: drain active jobs, disable shot editing, QA and candidate flags for new jobs, and restore workload model overrides as needed. Existing persisted edit lists remain authoritative on resumed jobs; retain a compatible renderer and the additive migrations. The earlier legacy alignment helper still requires code rollback if you need its old behavior. No existing completed output is rewritten.

## Phases 4–5: implemented opt-in paths

Directed still motion uses one motion per image: push, pan, vertical reveal, hold, handheld sway, or focus simulation. It replaces the legacy stacked transforms. Edited shots use planned normalized focal coordinates and motion intensity; an approved image review can supply a model-observed focal point. Standalone legacy still opt-in uses conservative text inference. True depth-separated parallax/rack focus is an optional future asset strategy, not simulated by duplicating a flat image.

Continuity preparation runs at the existing pre-imaging barrier: both orchestrators await `persistMusicResult`, which prepares and persists the first-scene anchor before their parallel image work starts. It reuses a saved anchor on retries; scene one reuses that image rather than generating it twice. Later Flux 3 requests receive its durable R2 URL plus the continuity bible and scene-specific direction. The model adapter supports up to ten references, but this initial pipeline uses one. Explicit model calls bypass continuity routing. Missing required anchors fail rather than silently producing unconditioned images.

Without QA, the anchor remains pending. With QA, approval requires passing identity/anatomy/artifact/composition/relevance checks; subsequent images are compared to the anchor and continuity brief. The quality model is a fallible visual reviewer, not a biometric identity verifier. Candidate image URLs are immutable and approved/rejected reports are persisted in `video_asset_reviews`. `readVisualReviews()` is authenticated and owner-scoped. Human review of the complete sequence remains required; no UI changes are included.

P-Video 2 routing is restricted to the existing Full AI helper; avatar/lip-sync providers are unchanged. Requests include motion/identity guidance, optional ending image, safety checks and `save_audio=false`. Model, resolution, muted status and fps are recorded; edited clips additionally persist measured source duration. The adapter accepts 1–20s V2 requests; edited shots intentionally request only their short span plus transition handle, rounded up. Legacy orchestration retains its 10s budget. P-Video remains the rollback. Provider/safety failures never trigger an alternate-model bypass; only measured undersized successful clips get the bounded replacement described above.

Provider contracts checked against the exact requested models: [Flux 3 Image schema](https://replicate.com/black-forest-labs/flux-3-image/versions/ec84b8fbf178998c3d5a2c3a32b4fdd850caac711a5145a1ede36e307ade7ca9/api) and [P-Video 2 schema](https://replicate.com/prunaai/p-video-2/versions/f53e5198d63aca9ba87c8234897f6a07394d345f2ebe9934d48ea07676e01a29/api). These are not Flux 3 Video or P-Video 2 Pro. Model IDs use the official model endpoints; live availability/schema behavior still needs verification with your account.

### Visual evaluation and promotion

`npm run eval:video-visuals` lists candidates/rubric without paid requests. Opt-in examples (set `REPLICATE_API_TOKEN` securely first):

```sh
npm run eval:video-visuals -- --live --model=flux-3-image --prompt="The same rider, now repairing the bicycle" --reference=https://YOUR_APPROVED_ANCHOR_URL
npm run eval:video-visuals -- --live --model=p-video-2 --prompt="The rider gently turns the wheel; one slow push; preserve identity" --image=https://YOUR_APPROVED_ANCHOR_URL --duration=6
```

Use the same prompts/anchors for legacy-versus-candidate comparisons. Review at least three repeated runs for hook, portrait, product, wide environment and difficult-hand/action cases across all aspect ratios. Score identity, wardrobe/geometry, action relevance, crop safety, anatomy, unwanted text, motion and ending continuity. Capture billed cost from Replicate, measured latency, failures and usable seconds. Save ephemeral outputs promptly; the evaluation runner does not upload them into user history. It never fabricates cost or quality scores. Do not promote until native-resolution playback and side-by-side review meet the original phase-4/5 quality and usable-seconds-per-cost exit criteria.

### Automated review and benchmark gate

- `npm run eval:video-visuals -- --live ... --qa` adds model-based review. Images compare to `--reference`; clips are decoded into eight ordered frames and compared with `--image`. This incurs OpenAI review charges as well as Replicate charges.
- `npm run eval:video-frames -- --live --file=/path/to/video.mp4 --brief="..." --reference=https://...` reviews an existing local clip without generating another one.
- Native `ffmpeg` and `ffprobe` are needed only on the evaluation machine, not Cloudflare. Optional `VIDEO_QA_FFMPEG_PATH` / `VIDEO_QA_FFPROBE_PATH` override executable paths. Tools are preflighted before paid video evaluation.
- Sampled-frame video review is an evaluation gate, not an automatic every-frame production clip filter. It can miss brief artifacts, lip-sync errors and sound problems. Native-resolution playback/human review is mandatory.
- `npm run eval:video-quality` lists the complete fixed case matrix without API calls. `--report=/path/to/runs.json` evaluates actual end-to-end evidence and exits nonzero for missing evidence or regressions.

Report format is an array of `BenchmarkRun` records (contract: `lib/video-quality/benchmark.ts`): `caseId`, unique `runId`, `variant` (`control`/`candidate`), `success`, `humanReviewed`, `costUsd`, `latencyMs`, `retries`, `usableSeconds`, and 1–5 `scores` for script/hook/narration/relevance/continuity/cuts/transitions/captions/music/motion/artifacts. Include three matched repetitions per case and variant. Failed attempts have zero usable seconds but still include their billed costs. Include retries, review and rendering in total cost; missing cost stays null, never zero. CLI `--billed-cost` can annotate a visual evaluation after obtaining a real invoice/dashboard figure; it is not a price estimator.

The gate requires complete human-reviewed coverage, candidate scores >=4, no per-case quality regression, no failure/retry-rate regression, p95 latency within 20%, non-worse cost per usable second, and a demonstrated quality or usable-cost improvement. It does not manufacture baseline results. No live model benchmark was run during this implementation.

## Scope and phase-6 handoff

Phase 6–7 implementation, configuration, migration and remaining quality gates are now documented in [video-quality-phases-6-7.md](./video-quality-phases-6-7.md). That handoff supersedes the future-tense voice/music roadmap below; it does not change the outstanding phase 0–5 live quality/cost gates.

The previous metadata-only editing gap is closed in the opt-in path: v2 contract, distinct shot assets, durable edits, natural narration runtime, bounded clip fitting/replacement, per-cut transitions and continuity approval are implemented. The model rollout and evaluation gates are executable and tested. The final code audit is in `docs/video-quality-phases-0-5-audit.md`.

Phase 6 (multilingual voice catalog, pronunciation/accent validation and story-tuned speech) may proceed as **development** after offline verification. Production quality/cost approval still requires migrations, coordinated deployment, account/model access checks and the live evaluation above. Additional hero-candidate selection, previous-ending-frame chaining, master-clip splitting and depth-aware parallax remain optional strategies from the original plan, not prerequisites to phase 6. Music expansion remains the later music phase. No UI/theme or billing price changes were made; extra shot/model/QA costs must be checked against current credits before public rollout.

# Combined video-quality rollout — phases 0–3

This is the cumulative checklist. You can defer staging/manual testing until the remaining phases are implemented; keep the changes out of production until that testing is complete. No deployment, live model call, secret update, or remote migration has been performed by this work.

## Required from you when ready

### 1. Apply migrations before deploying code

Apply through your normal Supabase migration workflow, in order:

1. `20261015120000_add_script_planning.sql` — narration locale, script model and optional production plan.
2. `20261015130000_add_audio_timeline.sql` — optional versioned timing metadata.

Existing rows get English/null defaults; no historical media is regenerated. The new schema retains existing ownership/RLS. Keep the additive columns if rolling the application back. Do not manually reapply a migration already recorded as applied.

### 2. Backend environment variables

Set these on the application backend hosting the internal workflow executor and Inngest handlers, not on the Remotion site:

```dotenv
OPENAI_VIDEO_SCRIPT_MODEL=gpt-6-luna
OPENAI_SHOT_PLANNER_MODEL=gpt-6-luna
OPENAI_VOICE_DIRECTOR_MODEL=gpt-6-luna
VIDEO_SCRIPT_PLANNING_ENABLED=true
```

Use `VIDEO_SCRIPT_PLANNING_ENABLED=false` until you are ready to test story/shot planning. Enabling it adds the outline and shot-planning calls; failed planning preserves the valid legacy scene flow. Phase 3 has **no additional environment variable** and no new API key or provider dependency.

Existing `OPENAI_API_KEY` and other provider/storage credentials remain unchanged. An existing `OPENAI_SCRIPT_MODEL` is still the fallback for workloads without their own override. To migrate the public tools too, configure these after their live checks:

```dotenv
OPENAI_SHORTS_SCRIPT_MODEL=gpt-6-luna
OPENAI_HOOKS_MODEL=gpt-6-luna
OPENAI_TITLES_MODEL=gpt-6-luna
OPENAI_CHANNEL_IDEAS_MODEL=gpt-6-luna
```

If neither a workload override nor the legacy override exists, the code defaults to Luna. A workload-specific override takes precedence over `OPENAI_SCRIPT_MODEL`, including during rollback.

### 3. Deploy the consumers of the shared timing code together

- Deploy the application backend (including Inngest and the internal executor).
- Redeploy the video-generation Cloudflare Workflow Worker through your existing deployment process. Its clip-duration calculation bundles `lib/remotion/scene-alignment.ts`, which now uses the new alignment helper. No Worker secrets or payload fields changed.
- No Remotion site/function redeploy is required **for phase 3 alone**: the renderer's prop contract is unchanged; scene frame boundaries are calculated before rendering. Later visual phases may require one.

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

The renderer still uses the original 5/6/9 scene assets. Extra planned shots are not rendered or duplicated yet; their aligned metadata prepares the later asset/editing phase. Fixed/equal presenter timing remains separate. Existing voice playback scaling to the selected runtime, video playback policy, caption styling, transitions, effects, provider models, UI and themes are unchanged.

## Validation before production

Offline checks:

```sh
npm run test:video-script
npm run test:video-timing
npm run test:billing
npx tsc --noEmit --incremental false
```

Use the evaluation commands and human quality rubric in `docs/video-quality-phases-0-2.md`. When ready, render representative moving/full-AI/stock samples for 30/60/90 seconds, compare scene starts with spoken phrases and caption highlights, review silence/tails, and inspect timeline fallback reasons. Also check one avatar/talking-character/gameplay sample to confirm their timing policies remain intact. Verify non-English voice compatibility and caption fonts separately; phase 2's language support is still a backend script foundation, not complete multilingual audio delivery.

Rollback: revert the timing code deployment in both the app and Workflow Worker; phase 3 has no runtime switch. Disable phase-2 planning and restore workload model overrides as needed. Retain both additive migrations. No existing output files are modified by deployment or rollback.

## Still deferred

New shot assets and actual shot-by-shot editing, transition redesign, still-image motion improvements, P-Video-2/model upgrades, expanded multilingual voice/music catalogs, story-driven voice tuning, and final rendered-quality evaluation remain later phases. No UI or theme changes are included here.

# Video quality: phases 0–2

For the latest combined migration, environment and deployment checklist, see [phases 0–3 rollout](video-quality-rollout.md). The sections below describe the original phase 0–2 implementation.

Implemented as backend-only changes. No UI, theme, render scenes, transitions, image/video providers, voice catalog, music catalog, credit prices, or scheduling behavior changed. No live provider evaluation or deployment was performed.

## Phase 0 — repeatable evaluation baseline

`npm run test:video-script` runs offline contract tests with mocked OpenAI/DB boundaries and a real in-memory PostgreSQL migration test. Network is blocked in these tests.

`npm run eval:video-script` lists nine fixed, synthetic evaluation briefs without calling providers. Coverage includes 30/60/90 seconds; moving/full_ai/stock; all three aspect ratios; English, Tamil, Hindi, Spanish, French, Japanese and Chinese; recurring subjects, factual explanations, emotional storytelling, and pronunciation-sensitive names.

Live runs are explicitly opt-in and incur charges. Export the API key securely in the current process; this runner does not load dotenv files. Run from the repository root:

```sh
npm run eval:video-script -- --live --model=gpt-4.1-mini --case=en-mystery
npm run eval:video-script -- --live --model=gpt-6-luna --case=en-mystery
npm run eval:video-script -- --live --model=gpt-6-luna --case=en-mystery --planning
```

Omit `--case` to run all nine cases. Repeat each model/case at least three times before comparison. First compare models without planning, then compare Luna planning off/on. This measures the migrated request contract on both models, not an exact replay of historical GPT-4 requests.

The runner emits JSONL: output, locale-aware duration estimate, successful response token usage, cached/reasoning tokens, application attempt number, wall time, planning outcome, and pending human review. Optional `--input-per-million`, `--cached-per-million`, and `--output-per-million` produce estimated USD cost; supply current prices for the selected model. Missing prices produce `null`, never a guessed zero cost. SDK HTTP retries and failed-request usage are not individually measured, so reconcile totals with the provider dashboard. Output contains the synthetic generated scripts; use access-controlled storage if adapting the runner to customer data.

### Human scoring and release gates

Score each dimension 1–5, with 1 unusable, 3 acceptable and 5 release-quality. Record reviewer, locale, fixture ID, model, planning flag and output alongside the scores.

| Dimension | What to assess |
| --- | --- |
| Hook and payoff | Specific opening; promised story resolves without invented claims |
| Narration | Natural speech, sentence endings, breath points, non-repetitive progression |
| Native-language quality | Fluent phrasing, correct names/numbers, no unintended language switching |
| Visual relevance | Each prompt depicts its narration rather than a generic illustration |
| Continuity | Stable identity, wardrobe, location, palette and camera language |
| Shot plan | Ordered exact anchors, purposeful shot changes and feasible motion |
| Voice/captions/edit/music | **Not scored by this script runner**; require rendered samples in later phases |

Gate: all structural checks pass; zero altered narration in production plans; native-speaker review for every enabled locale; average quality at least 4/5 with no critical dimension below 3; no material regression against the chosen baseline. Establish acceptable p95 latency and cost-per-success thresholds from actual runs before production promotion. Mock tests prove contracts, not model output quality or account access.

## Phase 1 — Luna migration

Default model: exact `gpt-6-luna`, Chat Completions, `reasoning_effort: none`, `max_completion_tokens`. GPT-4 rollback requests omit the reasoning parameter. Script packs and voice direction use strict JSON schemas with runtime validation. Refused/truncated main script responses are not accepted as valid output. Existing public tools retain their existing JSON contracts and validators.

Model resolution is workload override → legacy `OPENAI_SCRIPT_MODEL` → `gpt-6-luna`:

| Workload | Override |
| --- | --- |
| Video narration/scenes | `OPENAI_VIDEO_SCRIPT_MODEL` |
| Optional production plan | `OPENAI_SHOT_PLANNER_MODEL` |
| Existing ElevenLabs voice director | `OPENAI_VOICE_DIRECTOR_MODEL` |
| Public shorts script tool | `OPENAI_SHORTS_SCRIPT_MODEL` |
| Hooks | `OPENAI_HOOKS_MODEL` |
| Titles | `OPENAI_TITLES_MODEL` |
| Channel ideas | `OPENAI_CHANNEL_IDEAS_MODEL` |

An existing `OPENAI_SCRIPT_MODEL=gpt-4.1-mini` will continue to pin unoverridden workloads. Do not assume deploying code alone activates Luna. To migrate only video scripts initially, set `OPENAI_VIDEO_SCRIPT_MODEL=gpt-6-luna` and retain the legacy pin for other workloads. Remove/change workload pins independently after their evaluations. No automatic cross-model fallback obscures which model served a request.

Official migration guidance used: [Using GPT-6](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-4.1). Account access and live request behavior still need staging confirmation.

## Phase 2 — versioned production plan and locale foundation

`VIDEO_SCRIPT_PLANNING_ENABLED=true` enables story-first planning for faceless generations: story outline → narration/scenes → shadow beat/shot plan. The outline uses the video-script model; the final plan uses the shot-planner model. This adds two bounded provider calls on a successful run. It also enables stronger hook/causal-progression/payoff narration instructions. It is off by default to protect cost and quality until evaluated.

The version 1 artifact contains:

- Story audience, objective, hook, payoff, CTA, tone/emotional arc, visual bible, narrator/music profiles and facts needing verification.
- Beats referencing unchanged legacy scene indexes: exact spoken text, purpose, emotion, quoted emphasis, pause/pronunciation suggestions and duration estimates.
- Shots referencing beats and exact ordered narration anchors: subject, action, setting, framing, motion, continuity, focal point, image/video prompts, source preference, transition intent and negatives.

Target shot ranges are 8–12 / 14–20 / 20–28 for 30 / 60 / 90 seconds. The existing 5 / 6 / 9 render scenes remain unchanged. The final shot pass cannot rewrite either the preceding story outline or the spoken narration; its output is a separate downstream direction artifact, not a new renderer. Invalid/unavailable planning records `planning_status=failed` and preserves the valid script; completed plans are stored separately. An outline failure falls back to the legacy narration prompt and skips shot planning. Disabling the flag stops future planning without deleting existing metadata.

Backend faceless creation accepts optional `narrationLocale` (BCP-47, e.g. `ta-IN`, `hi-IN`, `es-MX`). Existing callers default to `en-US`; no selector was added. Seven language families are initially accepted, with regional variants retained. The language derives from the locale. The shared orchestration adapter loads it from the generation row, so both Cloudflare and Inngest, retries, and old queued payloads use persisted settings without changing Worker payloads. Other generator families retain their existing English defaults and do not run the shadow planner.

Visual/search prompts remain English. Non-English narration uses `Intl.Segmenter` word boundaries and **provisional**, locale-specific pacing estimates, not the old English-only regex. These estimates need calibration against actual speech. Non-English scripts outside the budget are rewritten up to three times, then fail rather than being chopped mid-sentence. Existing English fallback behavior is retained.

This is script-language support, **not a claim of end-to-end multilingual voice quality**. No new ElevenLabs models, voices, language selection, pronunciation dictionaries, music generation or story-driven TTS settings are activated here. Plan pronunciation/emotion/music directions are metadata for later phases. Actual audio alignment, locale-aware caption fonts, voice compatibility and natural pacing require those phases and native-speaker review.

Persistence: additive `narration_locale`, `script_model`, `production_plan` and `planning_status` columns, typed row contract, creation, shared workflow read, script persistence, retry preservation, and authenticated/RLS-scoped `readScriptPlan()` helper. No new public endpoint or permissions were added.

## Your rollout steps

1. Apply `supabase/migrations/20261015120000_add_script_planning.sql` through your normal Supabase migration process **before** deploying this application code. Existing rows receive the English default and null plan metadata. Do not run the migration twice manually.
2. Deploy the app/backend that hosts the internal executor and Inngest handler. No Worker payload/configuration change is required for this phase. New columns should remain in place if application code is rolled back.
3. Set the desired workload overrides on that backend. Check any existing legacy override. Leave `VIDEO_SCRIPT_PLANNING_ENABLED=false` initially.
4. Run a staging Luna request and then paired live evaluations. Confirm access, request compatibility, natural output, latency and cost. Test public tools and voice direction separately before migrating their traffic.
5. Enable `VIDEO_SCRIPT_PLANNING_ENABLED=true` in staging; verify persisted completed plans and safe fallback. Review results before enabling it in production. There is no automatic percentage rollout—use separate staging/deployment configuration for the canary.
6. Keep current users on the default locale until matching TTS voices, captions and actual rendered samples are reviewed. The optional backend field is ready for an eventual UI phase, but no UI changes are required now.

Rollback: set the relevant workload override back to your still-supported baseline, or unset workload overrides and restore `OPENAI_SCRIPT_MODEL`. Set planning to `false`; retain the additive database columns. A legacy pin is a temporary rollback, not a solution past its provider retirement date.

## Deferred intentionally

Exact word/audio-driven shot boundaries, replacing the existing cuts/transitions, improved still-image motion, image/video model upgrades including P-Video-2, expanded ElevenLabs multilingual voice/music catalogs, automated voice casting and emotional tuning, and rendered quality checks remain later phases. Those are what will change the finished video's editing and sound; this release establishes their tested backend foundation.

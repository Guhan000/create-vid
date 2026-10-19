# CreatVid Video Workflow — Error & Quality Audit Report

## Context

Generations fail often during the workflow across video types (faceless moving / full AI / stock, avatar, talking-character, gameplay). This is an analysis-only report (audited 2026-10-19 on branch `video-upgrade-impl`). Fixes are a separate, later task.

**What was checked**
- **Orchestration:** `workers/video-generation-workflow.ts` is the active orchestrator (`VIDEO_ORCHESTRATOR=cloudflare` in `.env.prod` and `.env.local`). It calls `app/api/internal/video-workflow/step/route.ts`, which is Next.js running on Workers via OpenNext. `inngest/generateVideo.ts` is a legacy duplicate.
- **Leaf modules:** voice/STT/music/mastering, Replicate (images, video, avatar), stock search, gameplay, R2, Remotion props/Lambda/compositions, quality gates, and the `docs/video-quality-*.md` / `docs/audio-mastering.md` docs.
- **Local tests:** `test:video-script`, `test:video-timing`, `test:video-quality`, `test:video-audio`, `test:multilingual`, `test:video-visuals`, `test:video-qa` and `test:audio-mastering` all **pass**. They are contract and unit tests with no network calls. Nothing tests the orchestrator against provider failures (429, moderation, timeouts) or real step-timeout behaviour. That is why these bugs reach production.
- **Needs confirming in provider docs or a dashboard** (marked *verify* below):
  - the Cloudflare Workflows default per-step timeout (believed to be 10 min);
  - P-Video Avatar's maximum audio length;
  - whether ElevenLabs Scribe accepts `en-US`-style locales.

---

## 1. Root causes (why errors happen across *all* types)

| # | Root cause | Effect |
|---|---|---|
| R1 | **One workflow step = one long, blocking HTTP call that does create → poll → download → upload → QA.** Examples: avatar polls up to 15 min (`lib/replicate/p-video-avatar.ts:35`), render wait up to 45 min (`lib/remotion/render-lambda.ts:12`, `REMOTION_RENDER_MAX_WAIT_MS=2700000`), P-Video 3 min. `callExecutor` has no fetch timeout (`workers/video-generation-workflow.ts:155`). | Steps go past the step timeout (*verify*). The retry **creates a new paid prediction or render** while the old one keeps running, so cost doubles and jobs fail. |
| R2 | **Paid work isn't idempotent.** No `predictionId`/`renderId` is saved before polling. Retries recreate Flux, P-Video, Avatar and Lambda renders (`persist-scene-image.ts:155-225`, `persist-scene-video.ts:106-165`, `trigger_render`). Reconcile and the presenter fitter bundle 2–5 TTS + LLM + STT calls into one step (`reconcile-narration.ts:238-306`, `fit-presenter-scene.ts:101-124`). | Every late failure re-pays for everything earlier in the same step. |
| R3 | **Errors are classified by matching message text** (`step/route.ts:100-176`). This goes wrong in both directions: (a) rate limits are marked permanent, e.g. `"Pexels … 429"` (`route.ts:153-160`); (b) permanent errors are retried: ElevenLabs 400/401 quota/404 voice (only 402 is permanent, `route.ts:126`), Flux/P-Video moderation rejections, music `bad_prompt`, palette errors, mastering config errors, Remotion version mismatch; (c) corrupt downloads are accidentally permanent because `"Invalid MP4 …"` and `"Missing measured clip duration"` match `"Invalid "`/`"Missing "`. | Jobs die on transient problems and burn retries on permanent ones. |
| R4 | **Producer and validator tolerances disagree.** The script word budget (`generate-script-pack.ts:20-24`, 130 words/60s ≈ 0.877× of target) is below the reconcile minimum (0.92×, `reconcile-narration.ts:14-15`). The presenter fitter accepts 0.85× of its target (`fit-presenter-scene.ts:110`) but the pace gate rejects under 0.8× of the scene (`mp4-duration.ts:131`). Alignment rejects a 1 ms overlap (`narration-alignment.ts:64-66,100-102`) while other checks allow 50–100 ms. | Output that is valid by one module's rules hard-fails in the next, often as a *non-retriable* error, after money is spent. |
| R5 | **Optional stages are mandatory.** Music (`workflow:1068-1084`) and final presenter-caption STT (`final-video-transcript.ts:138-149`) have no fallback, so one silent clip or music refusal kills the whole video. | Avoidable total failures. |
| R6 | **No rate pacing outside Full AI.** Faceless images use `Promise.all` over all scenes (`workflow:508`). Talking-character "video voice" scenes use `Promise.all` with no pacing (`workflow:705`). Full AI paces at 12 s (`workflow:613`). `Retry-After` is ignored everywhere. Replicate poll errors (one 502/429) abort the step (`flux-schnell.ts:178`, `p-video.ts:114`, `p-video-avatar.ts:114`). | 429 bursts and lost in-flight predictions. |
| R7 | **Missing timeouts and cancels:** Pexels/Pixabay search, Flux and stock downloads, presenter stream, R2 `FetchHttpHandler` (no `requestTimeout`, `lib/r2/client.ts:26`), ElevenLabs stream reads (`stream-to-buffer.ts`), music HEAD/GET. Replicate timeouts never call `urls.cancel`. | Hung steps; orphaned predictions keep billing. |
| R8 | **Operational gaps.** (a) If `mark_failed` itself fails, the row stays `running` forever and credits stay reserved; there is **no stale-job sweeper**. (b) Raw provider JSON is written to `error_message` and shown to users (`persist.ts:446-456`). (c) Two ~1,300-line orchestrators duplicate the logic and have already drifted: Cloudflare doesn't enforce "gameplay requires voice" (Inngest does, `generateVideo.ts:387`). (d) None of the `VIDEO_*` quality flags appear in `.env.prod`, so phases 0–8 are **off** unless they're set as Worker secrets (*verify*). Several flag combinations hard-fail every job (see §3). | Stuck jobs, confusing errors, behaviour that differs by environment. |

---

## 2. Per-video-type failure map (most likely errors first)

| Type | Top failure points |
|---|---|
| **Faceless – moving (images)** | R4 script-length vs reconcile (rewrite loop, then permanent `NarrationTimingFitError`); unbounded parallel Flux causing 429s (R6); moderation retried with the same prompt (P1-8); music failure kills the job (R5); continuity references silently dropped, yet scenes still run one at a time (`persist-scene-image.ts:131`). |
| **Faceless – full AI** | Long P-Video steps and no cancel on timeout (R1/R7); "undersized clip" retry is a no-op at the 10 s cap (`persist-scene-video.ts:148`); P-Video 2 "final" forces 1080p and bills a 720p user at 1080p rates (`persist-scene-video.ts:96`); with shot editing on, up to 28 sequential P-Video clips at 12 s pacing (time and cost blow-up; check the credit estimate). |
| **Faceless – stock** | **Pexels 429 is a permanent failure** (P0); whole stock MP4 buffered in Worker memory, no size cap or timeout (`persist-stock-video.ts:87-107`, 128 MB limit); **clips play fast-forwarded up to 4×** because the full source length is divided by the scene length (`build-input-props.ts:252-257` + `persist-stock-video.ts:125`); landscape clips centre-cropped into 9:16 because there is no score threshold (`scoring.ts:44-52`); duration filter applied only to the top candidate (`persist-stock-video.ts:45`); Pexels `locale=en-US` hard-coded and non-Latin keywords stripped (`query.ts:49`). |
| **Avatar** | One prediction for the whole 30/60/90 s script, polling up to 15 min in one request (R1; check the model's max audio, *verify*); preset `videoPrompt` ignored and `"The person is talking."` hard-coded (`persist-avatar-video.ts:39`); reported duration is the target, not the measured length; non-English narration gets no timing correction (`synthesize.ts:317-333`, no `maxDurationSeconds`); final caption STT gets the raw locale (P0-3). |
| **Talking-character – manual voice** | **Fitter/pace-gate tolerance gap**: audio is accepted, then the clip is rejected as "excessive retiming", and each retry pays for Avatar again (`fit-presenter-scene.ts:110` vs `mp4-duration.ts:131`); one weak LLM rewrite throws a permanent `PresenterSceneTimingError` (`fit-presenter-scene.ts:81-85`); equal split `min(10, total/scenes)` makes 90 s/6 scenes = 60 s, while the word-weighted `presenterSceneDurationMap` (`lib/video-workflow/presenter-timing.ts:14`) is **never used**; one silent clip kills captions (R5). |
| **Talking-character – video voice** | Always English (US) "Zephyr" voice regardless of locale (`persist-talking-character-video.ts:100-103`); no speech-length fitting, so 30 words in a 7.5 s slot are rejected at 1.6×; all scenes fire in parallel (R6). |
| **Gameplay** | Clip metadata assumed (30 s, 1080p, `route.ts:386`, `gameplay/catalog.ts:33-44`) and never checked against R2; music and voice issues shared with faceless; the Cloudflare orchestrator doesn't require a voice. |
| **All types – render** | **A failed Lambda render is never re-triggered**: retries re-poll the same dead `renderId` (`render-lambda.ts:214-223`, `workflow:1206-1215`); a **240 s Lambda timeout caps the whole render** (`REMOTION_FUNCTION_NAME=…-240sec`, `package.json` deploy script); default 30 s `delayRender` with no `onError` fallback on `OffthreadVideo`/`Img` (`remotion/Scene.tsx:104,134-147`); CJK caption fonts load every subset in every chunk and `.catch(cancelRender)` (`remotion/caption-font.ts:483`, `CaptionTrack.tsx:265-270`); Inter is never loaded (fallback font in Lambda); `"remotion": "^4.0.448"` is not pinned while `@remotion/*` are. |

---

## 3. Findings by priority

### P0: blocks or crashes generation
| ID | Where | Failure | Fix direction |
|---|---|---|---|
| P0-1 | `step/route.ts:153-160`, `persist-stock-video.ts:48-58` | Pexels/Pixabay 429 is classed permanent, so the stock job dies | Retriable plus `Retry-After`; skip a rate-limited provider for the rest of the scene; keep "no match" separate from "provider error" |
| P0-2 | `fit-presenter-scene.ts:110` vs `lib/video-quality/mp4-duration.ts:131` | Talking-character clip accepted by the fitter, then rejected by the pace gate; repeated on every retry | Lower bound `max(0.85×target, 0.82×D)`, or check pace against the audio length |
| P0-3 | `workflow:1167`, `inngest/generateVideo.ts:1200` → `speech-to-text.ts:51` | Final presenter-caption STT sends `en-US` and Scribe expects ISO-639 (*verify*); the voice path already normalises (`route.ts:301`) | Normalise with `Intl.Locale(x).language` inside `transcribeAudioFromUrl` |
| P0-4 | `render-lambda.ts:214-223`, `workflow:1178-1215` | A fatal Lambda render is retried by polling the same dead `renderId` | Merge trigger and wait into a bounded re-render loop |
| P0-5 | `package.json` `remotion:lambda:deploy-function --timeout=240` | 90 s / 1080p / stock renders hit the 240 s main-function limit | Redeploy at 600–900 s; update `REMOTION_FUNCTION_NAME` |
| P0-6 | `persist-stock-video.ts:87-107` | Full MP4 buffered in the 128 MB Worker; no timeout | Stream via `uploadPublicVideoStream` with a byte cap and `AbortSignal.timeout` |
| P0-7 | `p-video-avatar.ts:35`, `persist-avatar-video.ts:35-44`, `workflow:671` | Avatar step can outlive the step timeout and the retry creates a 2nd prediction (*verify* timeout) | Split into create (save `predictionId`) and poll with `step.sleep` |
| P0-8 *(only if mastering enabled)* | `services/audio-mastering/process.ts:55-56,87-88` | `-map 0:a:0` fails on silent renders (no voice, no music) after the render is paid for | Probe for audio and skip, or fall back to unmastered |
| P0-9 *(only if shot editing enabled)* | `production-plan.ts:227` vs `edit-decisions.ts:246-257` | Allowed shot counts can't fill 60/90 s inside the 2.5–4 s pacing, so "No safe phrase-aligned edit" fails permanently | Derive `SHOT_RANGES` from the pacing bounds, or raise max to 5–6 s |

### P1: frequent failure or clearly bad output
- **Retry/idempotency (R1–R2):** Replicate poll errors abort the step (fix: 3–5 poll retries); no `urls.cancel` on timeout; retries recreate succeeded predictions; `trigger_render` isn't idempotent; `wait_render` re-runs video mastering on each retry.
- **Error classification (R3):** ElevenLabs 400/401/403/404/422 should be permanent (`route.ts:126`); moderation errors (`flux-schnell.ts:189`, `p-video.ts:125`) should get one sanitised-prompt retry and then fail permanently; MP4 parse errors should be retriable; music `bad_prompt` should keep the provider body (`elevenlabs/music.ts:52`). **Fix: replace text matching with typed errors** (`RetriableError`/`PermanentError` carrying provider and status).
- **Script/timing (R4):**
  - Raise the word budget minimum to `ceil(0.93 × seconds × rate)` (`generate-script-pack.ts:20-24`, plus the 0.7× non-English fallback at line 338).
  - Lengthen short drafts rather than returning them (`:643-647`).
  - TTS speed calibration of 3.35 w/s vs the 2.47 w/s budget nearly always forces a 2nd paid call and drops `style` (`synthesize.ts:39,365`).
  - Empty STT words are treated as a timing issue and trigger two paid rewrites (`speech-to-text.ts:65` → `reconcile-narration.ts:201-242`); make them a retriable STT error instead.
  - `InputAnalysisError` on a truncated `length` response is permanent (`analyze-input.ts:88-128`, `route.ts:107`).
  - One failed presenter rewrite is permanent (`fit-presenter-scene.ts:81-85`).
- **Optional stages (R5):** music should fall back to `null` (`workflow:1068`). User prompt and title in the music prompt cause refusals (`persist-background-music.ts:102-103`). The palette BPM conflict throws (`:127-133`, `composition-plan.ts:393`). One silent presenter clip kills captions (`final-video-transcript.ts:138`).
- **Pacing (R6):** cap faceless image concurrency at 2 (same as Full AI); pace video-voice talking-character scenes; honour `Retry-After`.
- **ElevenLabs:**
  - Model fallback fires on auth, quota and mastering errors, and still sends `languageCode` to `multilingual_v2` (`synthesize.ts:256-287`).
  - 3-letter language codes (`ast`, `ceb`, `fil`, `yue`…) sent as `languageCode` (`model-routing.ts:51`, `locale.ts:15-22`).
  - SDK default 240 s × 3 attempts, with no idle timeout on streams.
- **Visual quality:**
  - Stock playback up to 4× (`build-input-props.ts:252-257`): use rate 1 and trim long clips; allow slight slow-down (≥0.9) for short ones.
  - Landscape stock in 9:16 (`scoring.ts`).
  - Talking-character video voice is English-only and has no speech fit.
  - Equal-split presenter timing; the unused word-weighted allocator.
  - `OffthreadVideo`/`Img` have no `onError` fallback and no `timeoutInMilliseconds` on `renderMediaOnLambda` (`render-lambda.ts:145-161`).
  - CJK font subsets loaded in full and `cancelRender` on font failure.
- **Captions/locale:** `captionLanguage` maps only 10 ISO-639-3 codes (`lib/captions/locale.ts:3-14`). Scribe returns codes like `deu`/`por`/`kor`, so caption fonts and the `transcript_language` gate break for most of the 87 offered languages; map them via `Intl.Locale`.
- **Ops (R8):**
  - Add a stale-generation sweeper: a cron in the existing `workers/credit-scheduler.ts` that marks `running` rows older than N minutes as failed, which triggers the credit refund already in `harden_credit_lifecycle.sql:228-236`.
  - Map provider errors to user-friendly `error_message` text and keep raw detail in logs.
  - Add `AbortSignal.timeout` to `callExecutor`.
- **QA gates (only when moved to `enforce`):**
  - Reviewer and inspection outages are cached as permanent rejections (`script-review.ts:56`, `gates.ts:81-84,124-131`).
  - `caption_narration_match` requires an exact match; use a WER threshold (`preflight.ts:91-97`).
  - The `music_ducking` gate contradicts the default flag (`preflight.ts:244-251`).
  - `VIDEO_QA_REQUIRE_COMPLETE=true` rejects 100% of jobs because several checks are always `unverified` (`gate-contract.ts:372-376`).
  - Pre-render media inspection runs one asset after another inside `trigger_render` (`gates.ts:188-275`).
- **Planning/shot editing (only when enabled):**
  - The 90 s planner runs out of tokens or time (`plan-script.ts:62-65`).
  - Byte-exact story/beat copy checks and ±0.25 s arithmetic checks discard plans (`plan-script.ts:107-110`, `production-plan.ts:243-276`).
  - A reconcile rewrite drops the plan (`reconcile-narration.ts:97`).
  - Flag combinations throw on every job (`generate-script.ts:19-23`); snapshot flags per generation at creation.

### P2: quality and robustness
- Fixed R2 keys plus `immutable` 1-year caching serve stale media or audio after a retry. Add `predictionId` or an attempt hash to keys (`upload-public-image.ts:40`, `upload-public-video.ts:37,81`, `upload-public-audio.ts`, `persist-voice-audio.ts:23`).
- The streaming MP4 parser rejects size-0 boxes and fragmented MP4s, and ignores `elst` (`mp4-duration.ts:35-71`).
- Stock duration comes from API metadata instead of measurement (`persist-stock-video.ts:125`).
- Music length uses the narration length while the video uses the target length, so music loops and restarts its "hook" near the end (`build-input-props.ts:204`, `MainVideo.tsx:97`).
- No-word transcripts cause 0-length segments and 3 s looping music (`narration-alignment.ts:26-31`).
- Scenes with no asset are silently dropped and the neighbours stretch (`build-input-props.ts:237-242`).
- 0.03 s caption words round to zero frames (`:343-353`).
- Thai/Burmese captions are joined with spaces; Chinese/Japanese break into flickering 2–3-character chunks; punctuation restore is all-or-nothing (`captions/locale.ts:20`, `chunk-words.ts:44`, `reconcile.ts:286`).
- Story-director tags like `[restrained]` may be spoken aloud by v3; one bad emphasis drops all directions (`story-director.ts:136-229`).
- Unguarded `JSON.parse` on `ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON` and `VIDEO_MUSIC_PALETTE_JSON`.
- `temperature` is always sent, which some reasoning models reject (`generate-script-pack.ts:560`).
- `Root.tsx:39` can produce NaN `durationInFrames`.
- Preset existence isn't checked and `MaxKeys: 100` has no pagination (`avatar/presets.ts:59-87`).
- Avatar and talking-character use `disable_safety_filter: true` on user prompts (`p-video-avatar.ts:83`).
- Gameplay footage (Subway Surfers, GTA, Minecraft) carries a licensing/ToS risk.
- **Docs drift:** `docs/video-quality-rollout.md` says "narration plays at 1x", but the code clamps 0.25–4× (`build-input-props.ts:231-234`). The phase-8 doc lists a ducking gate while its baseline sets ducking off. The `scene-count.ts:4` comment says 7–8 scenes but the code returns 9.

---

## 4. Recommended fix roadmap (for the later implementation task)

**Phase A — stop the bleeding (small, high-impact edits)** — ✅ implemented 2026-10-19 (`lib/video-workflow/errors.ts`, `lib/replicate/poll.ts`, regression test `tests/video-script/workflow-errors.test.mjs`). Deferred from A: retry-with-sanitised-prompt for moderation (now fails fast and permanently instead), music length vs video length (intentional source-audio design, flag-gated). Lambda redeploy at `--timeout=600` + `REMOTION_FUNCTION_NAME` update is a manual step.
1. Typed errors (`lib/video-workflow/errors.ts`: `PermanentStepError`, `RetriableStepError` with provider and status), used in `step/route.ts` instead of text matching. Covers P0-1, ElevenLabs 4xx, moderation, MP4 parse, music and palette errors.
2. Make music optional, and drop a single silent presenter scene from captions instead of failing.
3. Fix the tolerance mismatches: script budget vs reconcile, fitter vs pace gate, alignment epsilon.
4. Normalise the STT locale centrally; map ISO-639-3 codes via `Intl.Locale` in `captionLanguage`.
5. Re-render on a fatal Lambda error; redeploy Lambda with a 600–900 s timeout; pin `remotion`.
6. Stock: rate 1 plus trim, a score threshold, streaming download with a size cap.
7. Add `AbortSignal.timeout` to all fetches (executor, stock, downloads, R2 `requestTimeout`, ElevenLabs `timeoutInSeconds`), and poll retries with backoff in the three Replicate clients.

**Phase B — durable steps (removes most duplicate spend)** — ✅ implemented 2026-10-20. Paid jobs are recorded in `video_generation_jobs` (migration `20261020100000`) via `lib/video-workflow/jobs.ts`; Replicate clients and the Lambda trigger resume a recorded job instead of creating a new one. The executor runs each action under a 7-minute deadline (`lib/video-workflow/step-deadline.ts`) and returns a pending marker that the workflow resumes after `step.sleep`. Replicate fan-outs run 2 at a time in both orchestrators; media keys carry the prediction id or a content hash.
- Split each Replicate and Lambda call into a `create` step (save the id, return quickly) and a poll loop of short steps with `step.sleep`. Reuse the existing id on retry; cancel on give-up.
- Pace parallel Replicate calls to 2 at a time everywhere (reuse `generatePremiumImages` in `workflow:393`).
- Content-addressed R2 keys.

**Phase C — per-type quality** — ✅ implemented 2026-10-20. Done: avatar preset prompt + measured duration; video-voice speech pre-fit; scene video/image load retries + still-image fallback; caption fonts load only the unicode slices in use and never cancel the render; Inter loaded for Latin styles; friendly `error_message` with support code (`lib/video-workflow/user-facing-error.ts`); NaN-duration/empty-visual guards; ≥1-frame caption words; TTS fallback only for model-side errors; permanent pronunciation-config errors; docs drift fixed. Not done, by design: word-weighted presenter timing (scene counts 5/6/9 already split 60s/90s into exact 10s clips; only 30s would change and it needs a render-timing change), per-scene avatar split (model's max audio length unknown), video-voice non-English (blocked at input validation already).
- Talking-character: use `presenterSceneDurationMap`; locale-aware voice and speech fit for video-voice.
- Avatar: preset `videoPrompt`, measured duration, per-scene split if over the model's max audio.
- `OffthreadVideo`/`Img` `onError` fallbacks; scoped font subsets; load Inter.
- User-friendly error messages.

**Phase D — ops and before enabling flags** — ✅ implemented 2026-10-20. Stalled-generation sweep (rows `running` with no update for 120 min → failed + refunded) runs in `workers/credit-scheduler.ts` every 15 min. `validateQualityEnvironment` rejects strict coverage + enforce and shot editing + script rollout; the ducking gate is `unverified` while ducking is off; reviewer/inspector outages are retriable and never served from cache; shot ranges/pacing fixed (60s: 15–20 shots, 90s: 21–28, ordinary shots up to 5s); planner budget 180s and 4000+750/shot tokens; story/beat copies compared after whitespace/quote normalisation; shot editing falls back to standard timing instead of failing; config errors are permanent; Cloudflare workflow validates payloads like Inngest; a test asserts every workflow action is handled by the executor. Inngest was kept (fallback only) — retiring it is a product decision.
- Stale-job sweeper and refund (`workers/credit-scheduler.ts`).
- Retire the Inngest duplicate, or factor the shared step logic so the two can't drift.
- Set and verify the `VIDEO_*` flags as Worker secrets, and extend `validateQualityEnvironment` (`lib/video-quality/rollout-config.ts`) to reject the deadly combinations (ducking-off + ducking gate, REQUIRE_COMPLETE + enforce, shot editing without planning).
- Fix the QA-gate outage caching, the shot-range math and the planner budget before turning those flags on.

---

## 5. Verification (for when fixes are implemented)
- Existing suites: `npm run test:video-script test:video-timing test:video-quality test:video-audio test:multilingual test:video-visuals test:video-qa test:audio-mastering`. All pass today and must keep passing.
- Add an orchestrator fault-injection test: mock the executor so each action returns 429, a moderation error, a timeout or a lost response. Assert retriable vs permanent handling and that no second `create` call happens after a saved id.
- Add tolerance property tests: any script inside the word budget passes reconcile, and any audio the fitter accepts passes `mp4-duration` pace.
- Run a manual smoke with `npm run video-workflow:dev` and `npm run dev`, one generation per type (moving, full_ai, stock, avatar, TC manual, TC video, gameplay) at 90 s / 9:16 in a non-English locale. Watch `wrangler tail` for step retries and duplicate prediction ids in the Replicate dashboard.
- `npm run test:video-render` for the Remotion smoke test after the Lambda redeploy.


---

## 6. Deploy checklist (all phases)

1. Apply migration `supabase/migrations/20261020100000_add_video_generation_jobs.sql` to production.
2. Redeploy the Remotion Lambda function (`npm run remotion:lambda:deploy-function`, now 600s) and put the new `-600sec` name in `REMOTION_FUNCTION_NAME` (`.env.prod` / Worker secrets).
3. Redeploy the Remotion site (`npm run remotion:lambda:deploy-site`) — Scene and caption-font changes run inside the render.
4. Deploy the app (`npm run deploy`), the video workflow worker (`npm run video-workflow:deploy`) and the credit scheduler (`npm run credits-scheduler:deploy`), at a quiet time.
5. Run `npm run check:video-quality-env` against `.env.prod`, then one 90s 9:16 generation per type (moving, full AI, stock, avatar, talking-character manual + video voice, gameplay), one in a non-English locale.

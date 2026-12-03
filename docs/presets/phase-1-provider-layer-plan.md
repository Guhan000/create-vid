# Phase 1 plan: provider layer (run any model on any provider)

Status: plan only, not approved. Ask before starting.

## Goal

One internal way to run a video model on **any provider** (Replicate, Atlas Cloud, fal, OpenRouter), with automatic fallback, safe retries and per-provider cost tracking. Presets (Phase 2) and the agent (Phase 5) build on top of it.

**Nothing changes for users.** With the switch off, every existing pipeline behaves exactly as it does today.

## What exists today

- `lib/replicate/run-video-model.ts` runs one Replicate video model. It's resumable and retry-safe:
  - The job id is recorded in `video_generation_jobs` before any waiting.
  - A retried step picks up the prediction it already paid for.
  - It never pays twice for an output that expired.
- `lib/replicate/poll.ts` handles polling with backoff, pausing near the step deadline, cancelling, and moderation-vs-retriable errors.
- `lib/ai-clip/models.ts` holds 6 models with input builders and capabilities: frames, references, seconds, resolutions.
- `lib/billing/provider-prices.ts` prices are **keyed by Replicate model only**. For example, Seedance 2.0 at 720p costs $0.18/s there, against about $0.097/s on Atlas.
- `video_generation_jobs.provider` has a database CHECK constraint that only allows `'replicate'` and `'remotion_lambda'`.
- Call sites: AI Clip, AI Film shots, 3D Story shots, presenter takes, scene videos, UGC product shots. Images go through `lib/replicate/flux-schnell.ts`, `pruna-v2.ts` and others.

## Design

### 1. Model catalog: `lib/providers/catalog.ts`

Logical models, independent of provider:

| Field | Example |
|---|---|
| `id` | `seedance-2.0`, `seedance-2.0-fast`, `kling-3`, `pruna-p-video-2-pro`, `wan-3`, `veo-3.1-fast` |
| capabilities | text→video, image→video, start/end frame, reference count, native audio, audio reference |
| limits | min/max seconds, resolutions, aspect ratios |
| `routes[]` | an ordered list of providers that serve this model (see below) |

Each **route** contains:
- the provider and the provider's own model id
- an input builder that turns our common request into that provider's JSON
- a price per second for each resolution
- whether it's enabled

The first enabled route is the primary; the rest are fallbacks in order.

The common request (`VideoJobRequest`) has these fields:
- prompt, seconds, resolution, aspect
- startUrl, endUrl, referenceUrls, audio on/off
- seed, plus optional extras for a specific model

### 2. Provider adapters: `lib/providers/adapters/*.ts`

Each adapter does only four things:
- `submit(input)` returns `{ externalId }`
- `status(externalId)` returns `running`, `succeeded(url)` or `failed(kind, message)`
  - `kind` is one of: `moderation`, `validation`, `transient`, `unknown`
- `cancel(externalId)`, best effort
- `outputTtlMs`: how long the provider keeps the result file

| Adapter | Phase 1 | Notes |
|---|---|---|
| `replicate` | ✅ wraps today's code | No behavior change |
| `atlas` | ✅ new | Seedance 2.0 / Fast at about half Replicate's price. API shape confirmed from Atlas docs in step 1.0. |
| `fal` | ✅ new | Queue API (`request_id`, status and response URLs) |
| `openrouter` | ⏸ adapter stub only | Video added April 2026. Activate once its model list and prices are checked. |

### 3. Runner: `lib/providers/run-video.ts`

This generalizes `runReplicateVideoModel`, keeping all its safety rules:
- **Idempotent start:** the job record now stores **which provider and route** were used, so a retry resumes on the same provider and never resubmits elsewhere.
- **Polling** with backoff, the step-deadline pause, and the timeout → cancel → retriable error behavior. Same as today.
- **Fallback rules:**
  - Fall back to the next route only when the job **was never accepted** (submit failed, provider down, HTTP 5xx or 429 on submit), or when it **failed as transient** without producing an output.
  - **Never** fall back on `moderation`: the same prompt would be blocked again, and it should fail clearly with the existing message.
  - **Never** fall back while a job might still be running and billing. Cancel first.
  - At most one fallback per job, and every fallback is logged.
- **Output expiry guard per provider:** the same "never pay twice" rule, using each adapter's `outputTtlMs` (Replicate is about 1 hour).
- **Result:** `{ videoUrl, provider, routeModelId, externalId, input }`. Callers then stream the file to R2 exactly as they do today. No buffering, which respects the executor memory limit.

### 4. Cost tracking

- Add a provider to the `VIDEO_PRICE_PER_SECOND` key, for example `atlas:bytedance/seedance-2.0`. Existing keys stay as they are, for Replicate.
- `provider-cost.ts` reads the provider from the job row, so real cost reflects the route actually used.
- The `video_generation_cost` PostHog event gets a `providers` property.
- Bump `PROVIDER_PRICE_VERSION`.

### 5. Database (one small migration plus the type update, same commit)

- Widen the CHECK constraint on `video_generation_jobs.provider` to also allow `atlas`, `fal` and `openrouter`.
- Update `VideoGenerationJobRow["provider"]` in `lib/types/database.ts`.
- You run it manually in the SQL editor, on dev first and on prod before merging.

### 6. Switch and secrets

- **One switch:** `VIDEO_PROVIDER_ROUTING=off|on`, default `off`. Off means every caller uses the existing Replicate path, unchanged.
- Route order lives **in code** (the catalog), not in env variables. That keeps your earlier "no extra envs" rule.
- **Secrets you set yourself** on the executor Worker and the app; I never see their values:
  - `ATLAS_API_KEY`
  - `FAL_KEY`
  - later, `OPENROUTER_API_KEY`
- A route whose key is missing is skipped automatically.

### 7. Who uses it in Phase 1

- **Only AI Clip** moves onto the runner, while the switch is on. It's the safest place to start: same models, a single clip, and immediate savings on Seedance (Atlas about $0.097/s against Replicate's $0.18/s).
- AI Film, 3D Story, presenter takes, scene videos and UGC **stay unchanged**. They move later, with presets.
- Images stay on Replicate in Phase 1. The catalog design allows image routes later; the "Your Pet" two-step test needs FLUX edits.

### 8. Concurrency

The existing `media` capacity gate (300) still applies. A per-provider limit gets added only if a provider's documented limit is lower; Atlas claims unlimited, fal and Replicate have limits. Nothing changes unless a limit is hit.

## Steps

| Step | Work | Done when |
|---|---|---|
| **1.0** | Read the Atlas, fal and OpenRouter API docs. Write down submit, status and cancel calls, output TTL, webhooks, error shapes and model ids for Seedance 2.0 / Fast, Kling 3 and Wan. | A short `docs/presets/provider-apis.md` you can check. No code yet. |
| **1.1** | Catalog + common request type + Replicate adapter (wrapping today's code) | Unit tests prove the Replicate input and output are **byte-identical** to today's AI Clip calls |
| **1.2** | Runner with idempotent resume, polling, the fallback rules and the expiry guard | Tests with a fake fetch: resume, timeout→cancel, moderation (no fallback), submit 5xx (fallback), transient failure (fallback once) |
| **1.3** | Atlas and fal adapters | Tests against recorded sample responses from the docs: submit, running, success, failure, moderation |
| **1.4** | Migration + types + cost keys per provider + the `providers` property in PostHog | The cost test for each provider passes, and existing cost tests are unchanged |
| **1.5** | AI Clip calls the runner when the switch is on | With the switch off, AI Clip tests are unchanged. With it on, the Seedance route goes Atlas first, then Replicate |
| **1.6** | Runbook: `docs/presets/phase-1-runbook.md` (migration, secrets, deploy order, test cases, rollback) | You can follow it on dev |

## Test plan (you run it on dev; I don't run paid generations)

1. Switch off: one AI Clip on Seedance comes out the same as today.
2. Switch on: AI Clip on Seedance 2.0 runs through **Atlas**. Check the video, the job row (`provider = atlas`), the cost in PostHog, and the Atlas bill.
3. Switch on, with a deliberately wrong Atlas key on dev: the same clip **falls back to Replicate** and finishes.
4. A blocked prompt fails with the moderation message and **doesn't** fall back.
5. Kill the step mid-generation (or redeploy): the retry **resumes the same job**, with no second charge.

**Rollback:** set `VIDEO_PROVIDER_ROUTING=off`. The migration only widens the allowed values, so it's safe to leave in place.

## Deploy order (same as today)

1. Migration on dev
2. Deploy the executor Worker, then the workflow Worker, then the app (dev)
3. Set the secrets
4. Run the tests
5. Prod: migration, then merge, then secrets, then the switch

## Not in Phase 1

- Presets, any UI change, the agent
- Moving other pipelines (AI Film, 3D, UGC, scenes)
- Image routing
- Routing text models through OpenRouter
- Our own GPUs
- Direct Google, Kling or ByteDance accounts

## Owner decisions needed before 1.0

1. **Accounts:** create Atlas (yes?) and fal (yes?) now. Is OpenRouter later OK?
2. **Primary route for Seedance in AI Clip:** Atlas first, Replicate as backup?
3. **Kling:** AI Clip has Kling 4.0 on Replicate ($0.157/s at 720p). Add fal or Atlas Kling routes in Phase 1, or keep Kling on Replicate only for now?
4. **Dev test budget:** about $5–10 for the test cases above.

**Estimated effort:** about 1–1.5 weeks of build, plus your dev test.

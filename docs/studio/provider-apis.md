# R1a · A0: provider API notes

- **Date:** read from the providers' public docs on 2026-12-05. This is step A0 of `r1a-engine-plan.md`.
- **Purpose:** what the R1a adapters must send and handle. No code yet.
- **Not tested live:** I don't make paid calls. Items marked **verify** get checked by one cheap real call on dev (§7).

---

## 1. Atlas Cloud (primary for video, images and the planner)

Sources: atlascloud.ai/docs (predictions, errors, webhooks, upload-files, data-retention, llm-protocols) and each model's `llms.txt` page.

### 1.1 Calls

| What | Call |
|---|---|
| Auth | `Authorization: Bearer apikey-…` |
| Video | `POST https://api.atlascloud.ai/api/v1/model/generateVideo` → `{code, data: {id, status}}` |
| Image | `POST https://api.atlascloud.ai/api/v1/model/generateImage` (same shape) |
| Status (both) | `GET https://api.atlascloud.ai/api/v1/model/prediction/{id}` → `data.status`, `data.outputs[]` (URLs), `data.error`, `data.error_code` |
| Webhook | `webhook_url` in the submit body (https, public, ≤ 1,024 chars) |
| Upload | `POST /api/v1/model/uploadMedia` (multipart `file`). Gives a **temporary** URL, so we won't use it |
| Cancel | **none exists** |

- **Status values:** `created`, `queued`, `processing`, `completed`, `failed`, `timeout`, `unknown`. Some pages say `succeeded`.
  - Our mapping: `created`/`queued`/`processing` → running; `completed`/`succeeded` → done; `failed`/`timeout` → failed; `unknown` → keep polling up to the step deadline.
- **Response wrapper (verify):** the docs disagree on whether fields sit under `data` or at the top level. The adapter reads both.
- **Polling:** every 5 s for video, 2 s for images. Video usually takes 30 s to 3 min.
- **Webhooks:** at-least-once delivery, about 10 retries, deduped on `session_id`.
  - Signed with Ed25519 over `"<timestamp>.<raw body>"`; public keys at `GET /api/v1/webhooks/jwks.json`. Reject timestamps more than 5 minutes off.
  - Payload: `status` (`OK` or `ERROR`) and `payload.status` (`completed` / `failed` / `timeout`), plus `outputs` and `error_code`.
- **Output lifetime:** 14 days by default. A header can only shorten it. We copy to R2 straight away anyway.
- **Errors:**
  - Over HTTP: retry 429, 500, 503, 504 and network errors; never 400, 401, 402, 403, 404 or 451.
  - **Moderation refusal:** arrives later as `failed` with **`error_code` 1039** ("input was rejected by content moderation").
- **Limits:** a limit applies per account and per model (429), but **no numbers are published** and no `Retry-After` header is sent. Our gate limit is a variable that we tune.

### 1.2 What this changes in the engine

- **No cancel and no idempotency key.** A submit that is retried blindly can bill twice. So:
  - The prediction id is written to `render_jobs` in the same step as the submit, before any waiting.
  - A submit that fails ambiguously (network drop after sending) is **not** resubmitted. The beat is marked "unknown" and looked up with `GET /public/v1/tasks` (recent tasks for our key). Field names: **verify**.
  - A beat that runs past its deadline is **not** sent elsewhere, because it may still finish and bill. We keep waiting for that job: its output lives 14 days, and the webhook or a later poll picks it up.
- **References must be URLs** (or base64). Cast sheets and frames are already in R2 under the public media host, so we pass those URLs.

### 1.3 Video models (exact ids)

| Tier | Model id | Fields |
|---|---|---|
| **Best** text → video | `bytedance/seedance-2.5-flash/text-to-video` | `prompt`, `duration` (4–30), `resolution` (`480p`/`720p`/`720p-esr`/`1080p-esr`), `ratio` (16:9, 4:3, 1:1, 3:4, 9:16, 21:9, adaptive), `generate_audio`, `return_last_frame`, `watermark:false` |
| **Best** first frame → video | `bytedance/seedance-2.5-flash/image-to-video` | `image` (first frame), `last_image`, `prompt`, same `duration`/`resolution`. **`ratio` only `adaptive`**: the clip takes the first frame's shape |
| **Best** references → video | `bytedance/seedance-2.5-flash/reference-to-video` | `reference_images` ≤ 10, `reference_videos` ≤ 5 (≤ 30 s total), `reference_audios` ≤ 5 (wav/mp3, 2–30 s, ≤ 30 s total). Prompt cites them as **`@Image1`, `@Video1`, `@Audio1`** |
| **Cheaper** · Seedance 2.0 Fast | `bytedance/seedance-2.0-fast/{text-to-video, image-to-video, reference-to-video}` | `duration` 4–15. References: 9 images, 3 videos, 3 audios (≤ 15 s total each). Prompt cites **"image 1", "video 1"**. Resolutions `480p`, `720p`, `720p-SR`, `1080p-SR`, `1440p-SR`. `ratio` enum as above (adaptive = first frame's shape) |
| **Better** · MAGI-2 | `sand-ai/magi-2/{text-to-video, image-to-video, reference-to-video}` | 1080p only, `duration` 5–30, **`aspect_ratio`** (16:9, 9:16, 21:9, 4:3, 3:4, 1:1), always has audio. Prompt ≤ 15,000 chars. References: 10 images, 5 videos, 5 audios ("references are free"); the docs give no citation syntax |

**Details that matter:**
- **No `seed`** on any of these. Regenerating gives a different take; the user picks with versions.
- **No 4:5.** For 4:5 we generate 3:4, and Remotion crops about 6% off the top and bottom.
- **First frame and references don't mix in one call** (separate model ids). Per beat the engine picks one mode:
  - **image-to-video:** the first frame is drawn from the cast sheets, at the exact target shape
  - **reference-to-video:** the cast sheets are passed directly

  Which mode holds faces better is lab item #1.
- **Voice references:** `reference_audios` lets us hand Seedance a character's voice sample (voice method (a) in the plan).
- **Prices:** each model page shows one per-second rate. Seedance 2.5 Flash shows $0.0787, which matches its **480p** price in your 2026-12-04 table, so the page shows the cheapest resolution. Your table stays the source:
  - 2.5 Flash 720p $0.1693
  - 2.0 Fast 720p $0.1548 (page: $0.072, likely 480p)
  - MAGI-2 $0.08

### 1.4 Image models (cast sheets, first frames)

| Model | Id | Inputs | Price |
|---|---|---|---|
| FLUX.2 Pro (text) | `black-forest-labs/flux-2-pro/text-to-image` | `prompt`, `size` "W*H" (256–2048), `seed` | $0.03 |
| **FLUX.2 Pro Edit** | `black-forest-labs/flux-2-pro/edit` | `images` 1–8 + `prompt`, `size`, `seed` | $0.03 |
| **Seedream 4.7 Edit** | `bytedance/seedream-v4.7/edit` | `images` 1–10 + `prompt`, `size` up to 4096² | $0.03 |
| **Nano Banana 2 Edit** | `google/nano-banana-2/edit` | `images` 1–14 + `prompt`, `aspect_ratio` (incl. 4:5, 9:16), `resolution` 1k/2k/4k | $0.08 |
| FLUX Schnell | `black-forest-labs/flux-schnell` | `prompt`, `size`, optional `image` | $0.003 |
| FLUX.2 Max | **not on Atlas** | — | — |

**My suggestion (your call, since you said you'd send image prices):**
- First frames on FLUX.2 Pro Edit or Seedream 4.7 Edit (3 cents).
- Cast sheets on Nano Banana 2 Edit (8 cents, 14 references, native 4:5/9:16).
- FLUX Schnell for cheap storyboard thumbnails on the Plan screen.
- FLUX.2 Max only through Replicate, if at all.

### 1.5 Planner: Gemini 4 Hydrogen

- **Id:** `google/gemini-4-hydrogen`. Context 1M tokens.
- **Price:** $1.5 in, $7.5 out, cache read $0.075 per 1M tokens.
- **Call:** `POST https://api.atlascloud.ai/v1/models/google/gemini-4-hydrogen:generateContent` with `Authorization: Bearer`. Streaming: `:streamGenerateContent?alt=sse`.
- **Gemini's own format only:** "The OpenAI SDK does not work with this endpoint". Request: `contents`, `systemInstruction`, `generationConfig` (example: `maxOutputTokens` 81920, `temperature` 0.7).
- **Checked live 2026-12-06:** any other field (`responseMimeType`, `responseSchema`, `thinkingConfig`) gets HTTP 400 "bad request". `generationConfig` takes only `maxOutputTokens` and `temperature`.
- **Reply:** OpenAI `chat.completion` shape: `choices[0].message.content`, `finish_reason` (`stop`/`length`/`content_filter`), `usage.prompt_tokens`/`completion_tokens`.
- **Still unknown:** thinking level, whether caching is automatic.
- **2026-12-06:** Atlas answers 400 even to its own minimal example for this account, so the planner now runs on GLM 5.4 through Atlas's chat route (`POST /v1/chat/completions`, `model: zai-org/glm-5.4`, $1.40 in / $4.40 out per 1M) via `PLANNER_MODEL`; see `lib/llm/atlas.ts`.
- **What we do:**
  - Put the JSON schema in the system instruction and ask for one JSON object.
  - Validate every reply with our zod schema.
  - On a bad reply, send one "fix this JSON" retry, then the fallback plan.
  - Log token counts from `usageMetadata` so the real cost per video is known.
- **Inputs:** it accepts images, so the planner can see the user's reference photos when it writes cast looks.

---

## 2. Replicate (Good tier, and same-model fallback)

Already used in Classic (`lib/replicate/p-video.ts`, `poll.ts`); the Studio adapter wraps the same calls.
- **Models:**
  - `prunaai/p-video-2-pro` (cost mode 768p $0.025/s)
  - `prunaai/p-video-2-pro-reference` (with reference images)
- **Calls:**
  - `POST /v1/predictions`
  - `GET /v1/predictions/{id}`
  - **cancel exists** (`urls.cancel`)
- **Output:** kept about 1 hour, so it's copied to R2 right away (the existing "never pay twice" guard).
- **Prompt:** the Pruna rules (short prompts, `<d>[Language] line</d>` for dialogue, `HARD CUT` for in-clip cuts) are in memory and carried over.
- **Fallback:** the Seedance and MAGI-2 routes on Replicate are used only if Atlas is down. Their Replicate ids and prices get checked when that route is switched on; it's off at first.

---

## 3. Loopling (built, switched off)

Sources: loopling.ai/seedance/docs (create, webhooks, errors, idempotency, results), loopling.ai/legal/terms.

| What | Call |
|---|---|
| Base, auth | `https://loopling.ai/v1`, `Authorization: Bearer lpl_…` |
| Submit | `POST /v1/video/generations` → 202, `{id: "vgen_…", status: "queued", ink_reserved, …}` |
| Status | `GET /v1/video/generations/{id}`: `queued`, `running`, `succeeded`, `failed`, `cancelled`; `progress` 0–100 |
| Output | `video.url`, signed, **valid 15 minutes**; `GET …/{id}/content` → 302 to a fresh one. Clips are **kept 7 days** |
| Cancel | `POST …/{id}/cancel`, only before the job reaches the provider (else 409) |
| Idempotency | **`Idempotency-Key` header supported.** A new key is needed after a 502/503 |
| Webhook | `webhook_url` per request. Standard Webhooks signing (HMAC-SHA256, `webhook-id` / `-timestamp` / `-signature`, `whsec_` secret). 7 attempts |

- **One body for all models:**
  - `model` (`seedance-2.5`, `seedance-2.5-flash`, `seedance-2.0`, `seedance-2.0-fast`, `magi-2`)
  - `prompt`, `aspect_ratio`, `resolution`, `duration`, `generate_audio`, `seed` (not on Flash or MAGI-2)
  - `first_frame_url` / `last_frame_url` **or** `reference_image_urls` / `_video_urls` / `_audio_urls` (not both)
  - `metadata`
- **Errors:**
  - 402 `insufficient_ink` / `key_ink_limit_reached`
  - 429 `rate_limit_exceeded` / `concurrency_limit` (Retry-After)
  - 502 `provider_error`, "the provider refused", not charged
  - 503 `provider_unavailable`
  - Failed jobs carry `error.code`, e.g. `provider_rejected` or `timeout`
  - **No documented moderation code.** We treat `provider_rejected` and 502 `provider_error` as a refusal.
- **Limits:** 10 running per account; 120 requests a minute per key.
- **Terms:**
  - No explicit grant for commercial use or resale of API output.
  - Real people's faces need consent.
  - Still the blocker for switching it on.

---

## 4. Side by side

| | Atlas | Loopling | Replicate |
|---|---|---|---|
| Cancel | ✗ | before start only | ✓ |
| Idempotent submit | ✗ | ✓ | ✗ (we resume by saved id) |
| Output kept | 14 days | 7 days (URL 15 min) | ~1 hour |
| Moderation signal | `error_code` 1039 | not documented (`provider_rejected`?) | error text (existing parser) |
| Webhook signing | Ed25519 (JWKS) | HMAC, Standard Webhooks | (not used) |
| Concurrency | not published | 10 per account | per account |
| Seed on Seedance | ✗ | ✓ except Flash | — |

---

## 5. Decisions this sets for A1–A2

1. **Polling first, webhooks later.**
   - Beats poll inside the Workflow (sleep 5 s between checks, cheap in Workflows), so the dev Worker needs no public webhook route yet.
   - Webhooks (Atlas Ed25519, Loopling HMAC) come before launch, to cut polling.
2. **"Never pay twice" rules per provider:** save the id before waiting; never resubmit an ambiguous Atlas submit; never fall back while an Atlas job may still run; use Loopling's idempotency key.
3. **Refusal codes:** Atlas 1039 and the existing Replicate parser map to `refused`: final, no fallback, the beat is refunded. Loopling's `provider_rejected` / 502 also count as refused, but Loopling's own terms are stricter than the model's, so that beat goes to Atlas once, and Atlas decides.
4. **Aspect:** first frames are drawn at the exact output shape (image-to-video has no ratio choice). 4:5 = 3:4 plus a crop.
5. **Planner adapter:** the native Gemini format on Atlas, with JSON validated by us whatever the schema support turns out to be.

---

## 6. Open (for you)

- **Image models:** pick from §1.4, or send the prices you meant to send.
- **Seedance 2.0 Fast price:** please confirm 720p is $0.1548/s (the page shows $0.072, which I read as 480p).

---

## 7. One cheap live check (you run it on dev, after A1)

A1 adds `scripts/studio/provider-smoke.mjs`. It makes four calls, prints the raw replies and runs nothing else:
1. Seedance 2.5 Flash, 4 s at 480p (about $0.32).
2. A FLUX.2 Pro Edit image ($0.03).
3. A Gemini 4 Hydrogen call asking for JSON with a schema (under $0.01).
4. A status read of each.

That settles every **verify** above: response wrapper, schema support, the tasks list and caching. Total under $0.40.

---

## 7b. ElevenLabs (A4: narration, voice samples, voice change, music, captions)

Plain `fetch` from the Worker (`lib/audio/elevenlabs.ts`); the SDK is too big for it. Endpoints and fields come from the installed SDK 2.43 types, since the docs site refuses automated reads.

| Use | Call | Notes |
|---|---|---|
| Narration, voice samples | `POST /v1/text-to-speech/{voice}/with-timestamps` | `eleven_multilingual_v2`; returns base64 audio + character timing (→ word captions, no STT needed). `speed` only when a line must fit its beat, at most 1.15 (range 0.7–1.2). No `language_code` for this model |
| Voice change (voice lock "convert") | `POST /v1/speech-to-speech/{voice}` | `eleven_multilingual_sts_v2`, `remove_background_noise`. We send the clip itself; clips over 40 MB keep their own voice. **Verify:** that it takes an mp4 |
| Captions for dialogue | `POST /v1/speech-to-text` | `scribe_v2`, `cloud_storage_url` (no upload), word timestamps; spacing and audio events dropped |
| Music bed | `POST /v1/music` | `music_v1`, `force_instrumental`, at least 3 s |
| Sound effects | `POST /v1/sound-generation` | from the beat's `sound` line, voice-change beats only |

Costs in `AUDIO_USD` are placeholders until the lab reads the real ones off the ElevenLabs usage page. Every call is logged as a render (kind `audio`) with a job row, so the lab sees them per episode.

## 8. Prompt guides (read 2026-12-06, used by `lib/engine/prompting.ts`)

The planner model writes content: shots, lines, sound and the first frame. Code writes each model's syntax, so a tier change re-writes the prompts without planning again.

| Model | Shots and cuts | Speech | Sound | References | Negatives |
|---|---|---|---|---|---|
| **Seedance 2.x** ([BytePlus guide](https://docs.byteplus.com/docs/en/modelark/seedance-2-0-prompt-guide.md)) | "Shot 1 (0-5 s): …", "Cut to Shot 2 …"; one camera move per shot; exact in-clip timing is approximate | `Mia says, whispered: {line}`; a language other than English is named ("says in Japanese") | `<sound>`; music would go in `(…)`, which we don't use | `@Image1` (2.5) or "image 1" (2.0), from `{{image:N}}`; headshot + full body, **not** multi-view sheets; at most 4 people | No parameter. A closing constraint sentence: subtitle-free, no text/logos/watermarks, no identical duplicate characters, consistent faces/outfits, natural anatomy, no music; style named to stop drift |
| **MAGI-2** ([Runware guides](https://runware.ai/docs/models/sandai-magi-2/guides/prompting.md)) | Opens with "A 10-second vertical scene …, 2 shots joined by hard cuts at 5 seconds."; "Shot 1, 0-5 s: …"; cuts land within ~0.25 s | `Mia says in a <voice>, <delivery> voice: "line"`; "in natural Spanish" | "Audio: only live sound cut to the picture: …"; "Only one person speaks at a time." | Not covered by the guide | Closing "No music, no subtitles, no captions, no logos, no watermarks, no readable text." |
| **Pruna P-Video 2 Pro** (official examples) | "Use the provided image as the exact first frame."; "[Shot 1] 0.00–5.00 seconds:"; "HARD CUT at 5.00 seconds." | `Mia whispered says: <d>[English] line</d>` | "Sound design: …. Music: none." | First frame (always, Good tier) | "Constraints: no subtitles, …" |
| **FLUX.2** ([BFL guide](https://docs.bfl.ai/guides/prompting_guide_flux2.md)) | First frames as its JSON prompt (scene, subjects, style, palette, lighting, mood, background, composition, camera) | — | — | "the character from image 1" | **Not supported**: constraints are written as what to show ("clean unbranded surfaces with blank signage", "razor-sharp focus") |
| **Nano Banana 2** (Google; page not fetchable by tools) | Cast references: one headshot + one full-body image, plain light-grey background | — | — | Edit: "Using the character in image 1, keep the face … exactly the same. Change only …" | Written positively ("one single view of this one character only", "clean, with no text") |

Shared shot rules the planner is given: one framing, one camera move with an end point, and one or two actions at a filmable speed per shot. Never rely on readable text in the picture (overlays carry it). Clips have no music (the bed is added in assembly). At most 4 people in a shot.

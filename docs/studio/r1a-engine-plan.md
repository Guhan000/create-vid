# R1a plan: the Studio engine

- **Status:** plan for owner approval, 2026-12-05. No code until approved, and I ask before each step.
- **Scope:** the one engine behind every Studio video. Idea or script in, finished video out, with a Plan screen, a Result screen and an owner-only lab page.
- **Not in R1a:** preset pages (R2), series workspace and release cadence (R3), editor (R4), Director/MCP (R5), long films over 3 minutes (R7).
- **Builds on:**
  - `product-flow-and-stack.md` (the one box, Plan → Render → Result, Remotion's job)
  - `studio-pivot-guide.md` (phases)
  - the owner decisions of 2026-12-03 to 2026-12-05 (below)

---

## 1. Decisions this plan follows

| Topic | Decision |
|---|---|
| Tiers (one model each, named in the UI) | **Good** = Pruna P-Video 2 Pro (Replicate) · **Better** = MAGI-2 (Atlas) · **Best** = Seedance 2.5 Flash (Atlas). **Seedance 2.0 Fast** as the cheaper Seedance option (owner, 2026-12-05) |
| Providers | **Atlas primary** for every model except Pruna. **Replicate** = same-model fallback. **Loopling** = first route for Seedance and MAGI-2 (owner turned it on, 2026-12-05), up to 8 jobs at once; overflow and fallback go to Atlas on the same model |
| Fallback rule | Same model on another provider only. Never a different model inside one episode. Never on a moderation refusal |
| Planner | **Gemini 4 Hydrogen on Atlas** ($1.5 in / $7.5 out per million tokens) writes the script and shot plan. The only planner, with no second option, and not shown to users (owner, 2026-12-05) |
| AI video use | Only for drama and consistent characters. Explainers use the planner + stock + Remotion motion graphics + ElevenLabs |
| Fan characters, celebrities | **Kept.** If a provider refuses, the shot fails clearly and its credits come back (§6) |
| Audio | Model's native audio first. ElevenLabs for narration, a consistent character voice and captions (speech-to-text) |
| Remotion | Assembly only: stitch, mix, captions, on-screen text/UI, export |
| Environment | Dev only (D1 `creatvid-dev`). Prod and Classic are not touched |

---

## 2. What the samples need, and how the engine answers

The bar is the 14 reference videos in `tmp/output-exp-sample`.

| Need | How |
|---|---|
| 10–25 cuts per minute | **The user's timing wins:** if the prompt or script gives cut timings ("0–7 s: …, 8–14 s: …", a 3 s cut, a 7 s cut), the plan keeps them exactly. Otherwise the default style: one generation = one **beat** of 8–15 s with 2–4 camera cuts written into the prompt (Seedance and Pruna both take in-clip cuts). We get the cut rate without paying the 4 s minimum per cut. Remotion trims the ends |
| Same faces across shots and episodes | A **cast sheet** image per character (made once, saved to `studio_cast`). Every beat gets the sheets of who is in it as reference images (Seedance 2.5 Flash takes up to 10), plus a first frame drawn from the sheets |
| Same voice across shots | Lab tests two ways (§5.4): (a) pass the character's voice sample as an **audio reference** to Seedance; (b) native audio, then ElevenLabs **speech-to-speech** to the locked voice |
| Readable on-screen text (phones, counters, titles) | Never asked of the video model, which garbles text. The plan lists **overlays**; Remotion draws them |
| All aspect ratios | 9:16, 16:9, 1:1, 4:5 end to end (plan → model → Remotion) |
| Captions | Captions v2 styles; three defaults matching the samples: word-pop, phrase, subtitles |
| Narrated long-form, explainers | Same engine, different shot **source**: stock clip, motion-graphics template or still instead of an AI clip (§3.3) |
| Series, "To be continued" | Plan has an end card; cast and look are saved on the project, so episode 2 reuses them (full series UI is R3) |
| Dubbing (v11 = same video in Russian) | Plan keeps the language per line. A dub = new narration/voice pass + new captions on the same picture. Built after R1a, but the data shape allows it now |

---

## 3. How it works

```
 Box (idea or script, format, length, look, tier, aspect, refs)
   │
   ▼
 1 PLAN  (Gemini 4 Hydrogen, no credits)
   story pass → beats, lines, cast, places, look, music mood
   shot pass  → per beat: source, prompt with cuts, refs, overlays, seconds
   rules      → lines never cut, lengths add up, refs exist, every speaker has a voice
   │
   ▼
 2 ESTIMATE + HOLD   credits per beat + assembly; one hold per beat
   │
   ▼
 3 CAST + FRAMES     cast sheets (once per character), first frame per beat
   │
   ▼
 4 BEATS             in parallel, behind provider gates; each beat:
                     submit → poll/webhook → stream to R2 → settle, or refund that beat only
   │
   ▼
 5 AUDIO             narration TTS · voice lock · music bed · speech-to-text for captions
   │
   ▼
 6 ASSEMBLE          EDL → Remotion Lambda (StudioEpisode) → R2
   │
   ▼
 7 RESULT            video, cost, per-beat regenerate, download, post/schedule
```

### 3.1 The plan is the contract

One JSON shape (`EpisodePlan`, zod-validated) goes from the planner to the engine, the Plan screen and later the editor and Director:

- **episode:** title, format, look, aspect, language, target seconds, tier, caption style, music mood, end card
- **cast[]:** id, name, fixed look (text), cast sheet key, voice (ElevenLabs id or "native")
- **places[]:** id, look, optional plate image
- **beats[]:**
  - id, seconds, source (`ai_video` | `stock` | `template` | `still`)
  - prompt, written with its in-clip cuts
  - cast ids and place id in the beat
  - dialogue lines `{speaker, text, language}`
  - narration text
  - overlays `{kind: phone | chat | counter | title | lower_third | caption_card, text, at, until}`
  - transition out

The user edits this on the Plan screen. A script stays word for word; the planner only splits it into beats.

**Idea or Script, and a script check:**
- The user picks **Idea** (prompt) or **Script** in the box.
- In Script mode, a **script check** reports whether the script works for the chosen length and format before any credits are spent: too long or short, missing speakers, unclear scene changes.
- The user can fix it or let ✨ Rewrite polish it.
- **The owner will add more script rules.** They go into the planner prompts and the check.

**Cut timing:**
- The user's own timings from the prompt or script are kept as written (beat boundaries and cuts).
- The default beat style (8–15 s with in-clip cuts) applies only when no timing is given.

### 3.2 Planner (Gemini 4 Hydrogen on Atlas)

- `lib/llm/`: one small interface (`plan`, `check`, `rewrite`). One adapter: **Atlas, Gemini 4 Hydrogen**. Users never see which model plans.
  - Calls use structured output (JSON schema), so a reply that doesn't parse is retried once, then falls back as AI Film v3 does today.
  - Long system prompts (look library, format rules) are cached, so repeat calls are cheaper.
- **Two passes,** reusing AI Film v3's proven rules (`lib/ai-film/v3-plan.ts`):
  - pass 1 writes the story
  - pass 2 plans the beats
  - deterministic code makes the plan safe to render: lines never dropped, about one beat per 10 s, lengths sum to the target, only known references, a voice per speaker
- **Cost per video** (estimate, including thinking tokens; the lab logs real usage):

  | Length | Gemini 4 Hydrogen |
  |---|---|
  | 60 s | ~$0.15 |
  | 3 min | ~$0.38 |
  | 10 min | ~$1.10 |
- **Your prompt/script rules (2026-12-06), built in A3.** The prompts live in `lib/engine/planner-prompts.ts`, so they can change without touching the engine.
  - **The user's words come first.** Code reads them in `lib/engine/brief.ts`: timed parts ("1-7 sec … 8-14 sec"), scene count, cut length ("3 sec cuts"), total length, and narration angle (first person, "you", he/she/they, or a plain story). The model is told these as hard rules, and code enforces them on its reply.
  - **With only an idea,** pass 1 reasons first (the user's rules, audience, core idea, hook, escalation, payoff, risks), then writes the story.
  - **Model prompts** follow each model's own guide, with its negative constraints (`lib/engine/prompting.ts`, provider-apis.md §8).
  - **How timing becomes clips:**
    - Each user part is a beat.
    - A part shorter than the model's minimum becomes a cut inside a clip, at the user's time.
    - A part longer than the maximum splits into clips.
    - With a cut length, every shot is that long.
  - **Scripts:** lines are numbered in code and carried word for word. The model only groups and stages them.
  - **Script check:** free rule checks in code, then a short Gemini review. ✨ Rewrite keeps the user's rules.
  - **Without the model** (`PLANNER_MODE` not live, or two bad replies), a basic plan is built from the brief in code, at $0.

### 3.3 Shot sources

| Source | Used for | Made by |
|---|---|---|
| `ai_video` | drama, characters, anything AI-looking | provider layer (Good / Better / Best) |
| `stock` | explainers, narrated real-world topics | Pexels/Pixabay (existing `lib/stock-video`); Storyblocks later if licensed |
| `template` | motion graphics: split screens, counters, lists, charts, quote cards (sample v1) | a Remotion template library; the planner fills in the text and numbers |
| `still` | a held frame, a cover, a map | image model + Remotion motion |

R1a ships `ai_video`, `stock` and **3 templates** (split-screen counter, title card, chat/phone screen). The library grows in the Q lab and R2.

### 3.4 Assembly (Remotion)

- One new composition, `remotion/studio/StudioEpisode.tsx`, reads the **EDL** from `studio_timeline`.
  - It does: beat clips with trims, transitions, overlays, captions, audio mix (clip audio + narration + music, ducking, loudness), and end card.
  - The existing `MainVideo` stays for Classic, untouched.
- Renders on Remotion Lambda. The dev Remotion site is deployed by you (`remotion:lambda:deploy-site` on a dev site name). Prod is not touched.
- The same composition will drive the editor preview in R4.

---

## 4. Provider layer (`lib/providers/`)

This is the earlier `docs/presets/phase-1-provider-layer-plan.md` design, rebuilt for Studio on D1 (the Classic pipeline keeps its own Replicate code).

- **Catalog** (`catalog.ts`): logical models with capabilities (seconds range, resolutions, aspects, number of reference images/clips/audio, native audio) and ordered **routes**. Each route has its provider, the provider's model id, an input builder and a price per second.
- **Adapters:** `submit`, `status`, `cancel`, `outputTtl`.

  | Adapter | R1a | Notes |
  |---|---|---|
  | `mock` | ✅ | Fixture clips and audio, $0. Default in tests and local dev (`PROVIDER_MODE=mock`) |
  | `replicate` | ✅ | Pruna; fallback for the others |
  | `atlas` | ✅ | Seedance 2.5 Flash, 2.0 Fast, MAGI-2 |
  | `loopling` | ✅ **on** | First for Seedance and MAGI-2; never for real-person or franchise beats |

- **Runner** (`run.ts`):
  - **Idempotent:** the provider job id is saved to `render_jobs` before any waiting, so a retried step resumes the same job and never pays twice.
  - **Polling:** 5 s minimum (Loopling's rule), or a webhook where the provider has one.
  - **Fallback rules:**
    - Fall back only when the provider never accepted the job (down, 5xx, 429) or it failed as transient with no output.
    - At most one fallback per beat.
  - **Output to R2:** streamed, never buffered (the executor memory lesson).
- **Gates:** a small Durable Object counts jobs in flight **per provider** and **per user**.
  - Loopling: at most 8 at once. That leaves 2 of their 10 for your Playground.
  - Atlas and Replicate: limits set as variables.
  - When Loopling is full or refuses, the beat goes to Atlas with the same model.
  - Per-user caps follow the plan, like today's capacity queue.
- **Spend guard:** `PROVIDER_MAX_USD_PER_DAY` on dev. Once it is reached, new beats are refused with a clear message. Loopling's own per-key spending limit is a second guard.
- **Sensitive content routing:** the planner marks beats with a real person or a franchise character. Those never go to Loopling (its terms ban them) and use Atlas.

---

## 5. Credits

### 5.1 Formula

```
beat credits     = ceil(seconds × route price per second ÷ credit value ÷ (1 − margin))
episode credits  = Σ beat credits + overhead per second × length
```

- **Credit value:** $0.0125. That's the top-up rate, $50 = 4,000 credits.
- **Margin:** 70% at list price. That keeps the blend with yearly discounts at 63% or more.
- **Route price:** the **Atlas** price (the primary route). Loopling only makes the margin bigger.
- **Overhead** covers planning, cast sheets, frames, voice, captions and Remotion. It's measured in the lab and set once.

### 5.2 Provisional numbers (Atlas prices you pasted on 2026-12-04)

| Option | Cost per second | Credits per second | 60 s of beats |
|---|---|---|---|
| Good · Pruna 768p | $0.025 | 7 | 420 cr |
| Better · MAGI-2 1080p | $0.080 | 22 | 1,320 cr |
| Best · Seedance 2.5 Flash 720p | $0.1693 | 46 | 2,760 cr |
| Seedance 2.5 Flash 480p (possible draft option) | $0.0787 | 21 | 1,260 cr |
| Seedance 2.0 Fast 720p | $0.1548 | 42 | 2,520 cr |
| Overhead (estimate, all tiers) | about $0.6–1.0 per minute | about 3–5 | about 160–270 cr |

- These replace the placeholder numbers in `lib/studio/catalog.ts`, where Best was still Seedance 2.5 standard at 80.
- Final numbers come once your Atlas image prices and plan prices are in.

### 5.3 Holds

- **One credit hold per beat** (reference = the beat's render id), plus one for assembly. The existing D1 ledger already does reserve → settle / refund per reference.
- So a failed or refused beat refunds exactly its own credits, and the rest of the video still bills correctly.
- Regenerating one beat on the Result screen is its own hold.
- The user sees the estimate before anything is spent. Rendering starts only after the hold succeeds.

### 5.4 What the lab checks before any number is final

- Real cost per episode (every provider call writes `cost_usd` to `render_jobs`)
- Seconds actually billed, since Seedance bills by video tokens
- Retry and fallback rates
- Voice method (a) vs (b)
- First frame vs reference-only for consistency

---

## 6. Refusals and failures

| What happens | Engine does | User sees |
|---|---|---|
| Provider refuses the prompt (moderation) | No fallback, no retry. Beat marked `refused`, its credits refunded | "The model refused this shot." Buttons: edit the line or prompt, or try another tier |
| Provider down or busy | Same model on the next route, once | Nothing, unless all routes fail |
| Beat fails after retries | Refund that beat | Episode shows the missing beat with "Regenerate". The video is still assembled from the rest, or held if the beat was essential (choice shown) |
| Planner fails | Retry once, then the deterministic fallback plan | A plan, never an error page |
| Daily spend cap hit (dev) | Refuse new work | Clear message |

The engine never rewords a prompt by itself to get past a provider's filter. The user decides what to change.

---

## 7. Data (D1, dev)

The `studio_*` tables from M1 already cover projects, episodes, shots, shot versions, cast, timeline (EDL), renders and render jobs. One Drizzle migration makes them fit this plan:

- **`studio_shots`:**
  - tier values become `good`, `better`, `best` (from `draft`/`standard`/`high`/`cinema`)
  - add `source`, `overlays` (JSON), `refs` (JSON) and `error`
  - status gains `refused`
- **`studio_episodes`:** add `plan` (JSON, the `EpisodePlan`), `tier`, `look`, `aspect`, `language`, `caption_style`, `estimate_credits`
- **`studio_projects`:** aspect gains `4:5`
- **`renders`:** kind gains `beat` and `audio`

You apply it with `npm run studio:db:migrate:dev`. Prod D1 doesn't exist until cutover.

---

## 8. Where it runs, and why prod is safe

- **A new dev Worker, `creatvid-studio-engine-dev`:**
  - a Cloudflare Workflow (episode = one workflow, each beat a step)
  - the gate Durable Object
  - the dev D1 binding
  - small bundle, no OpenNext
- **Not touched:** the prod video workflow and executor Workers, and the Classic pipeline (`lib/ai-film`, `inngest`, `remotion/MainVideo`). The engine imports AI Film's pure helpers (rules, continuity) but does not change them.
- **The app (dev, studio flag):**
  - The Create box starts a plan.
  - New pages: `/make/[episodeId]` (Plan → Render → Result in one page), and `/lab`, owner only.
- **Secrets you set on the dev Worker** (I never see them):
  - `ATLAS_API_KEY` (video, images and the planner), `REPLICATE_API_TOKEN`, `ELEVENLABS_API_KEY`
  - Remotion AWS keys
  - later, `LOOPLING_API_KEY`
- **Variables:** `PROVIDER_MODE`, `PROVIDER_MAX_USD_PER_DAY`, gate limits.
- **I run no paid calls.** Tests use the mock provider and in-memory D1. You run the lab on dev under the daily cap.

---

## 9. Steps (ask before each)

| Step | Work | Done when | Rough time |
|---|---|---|---|
| **A0** | Provider API notes: Atlas (Seedance 2.5 Flash, 2.0 Fast, MAGI-2, image models), Loopling, Replicate Pruna. Submit, status, webhook, cancel, output lifetime, errors, refusal shape, reference limits | `docs/studio/provider-apis.md` for you to check. **Needs:** Atlas API docs (I'll try fetching them; you paste them if the site blocks me, as the pricing page did) | 0.5 day |
| **A1** | `lib/providers`: catalog, mock, Replicate, Atlas, Loopling, runner, cost recording. **Done 2026-12-05** (`npm run test:studio-providers`, 22 tests) | Tests: resume without double pay, timeout → cancel, refusal (no fallback), 5xx (fallback once), output streamed to R2 | 2 days |
| **A2** | Engine Worker: Workflow + gate Durable Object + daily spend guard + dev config + migration. **Done 2026-12-06** (`npm run test:studio-engine`, 10 tests) | Mock episode runs end to end in tests: plan → holds → beats → refund of a failed beat → settle | 2 days |
| **A3** | `lib/llm` + planner (2 passes + rules) + `EpisodePlan` schema. Your prompt/script flow folded in. **Done 2026-12-06** (`npm run test:studio-engine`, 18 planner tests) | Fixture tests: script kept word for word, lengths add up, overlays and cast valid, fallback plan on bad output | 2 days |
| **A4** | Cast sheets + first frames + audio (narration, voice lock both ways, music, speech-to-text) | Mock tests; one real run by you on dev. **Built 2026-12-06** (`npm run test:studio-engine`: engine 12, media 12). Your real run is deferred to the end with the other live checks | 1.5 days |
| **A5** | `StudioEpisode` composition: EDL, trims, transitions, overlays (3 templates), captions (3 styles), mix, 4 aspects | Remotion Studio previews of a fixture EDL in all 4 aspects; screenshots for you. **Built 2026-12-06** (`npm run remotion:studio` → `StudioPreview-*`; stills in `tmp/studio-a5-previews/`) | 2 days |
| **A6** | Screens: Create box → `/make/[id]` (Plan edit, estimate, Render progress, Result with per-beat regenerate, download, schedule) + `/lab` (same idea across tiers side by side, cost, time, raw plan) | Screenshots on phone and desktop; `npm run lint`, tests, build. **Built 2026-12-06** (`npm run test:studio-engine`: make 8). Screenshots and `next build` wait for your test session (pages need a signed-in Studio account and the deployed engine) | 2.5 days |
| **A7** | Runbook (`docs/studio/r1a-runbook.md`): migration, secrets, deploy order, your 5 test prompts, rollback. Tracker updated. **Done 2026-12-06**: you ran A1–A6 live on dev the same day (planner on GLM 5.4, Lambda assembly working) | You can follow it on dev | 0.5 day |

About 2.5 weeks of build. Then the **Q output lab** begins: you run your own prompts, and we tune planner prompts, voice method, references and credit numbers in this order:
1. free prompt
2. drama
3. narrated story
4. presets

---

## 10. Decisions

**Answered 2026-12-05:**
- Cheaper Seedance option = **Seedance 2.0 Fast** (720p, $0.155/s, 42 cr/s). Flash 480p is not offered for now.
- Credit formula (§5): **approved**.
- Planner = **Gemini 4 Hydrogen on Atlas** ($1.5 / $7.5 per million tokens, cache read $0.075). No second planner; not shown to users.

The original questions:

1. **The cheaper Seedance option.**
   - On Atlas, Seedance 2.0 Fast 720p ($0.155/s) is only 9% cheaper than 2.5 Flash 720p ($0.169/s).
   - Seedance 2.5 Flash at 480p ($0.079/s) is **about half the price, on the same model**.
   - My advice: offer **Flash 480p** as the cheap Seedance option, and keep 2.0 Fast in the catalog only for the lab. OK?
2. **Credit formula:** 70% margin at the top-up credit value, one hold per beat, overhead added per second (§5). OK?
3. **Planner:** answered above (Gemini 4 Hydrogen only).
4. **Inputs I need before the step that uses them:**
   - Atlas API docs (A0, if my fetch is blocked)
   - Atlas image prices (A4)
   - your prompt/script flow (A3)

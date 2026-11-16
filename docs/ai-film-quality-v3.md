# AI Film quality v3: runbook

The plan is in `~/.claude/plans/ai-film-quality-v3.md`, and v2's runbook is `docs/ai-film-quality-v2.md`. This covers AI Film only. Other modes, credits and the database are unchanged.

## Switch and safety
- **`AI_FILM_QUALITY_V3=true`** plans NEW films as v3. It's off by default (unset means off). With it off, new films plan as v2 exactly as in prod today.
- **Set it in both places:**
  - The **executor Worker** (the Cloudflare workflow plans films there).
  - The **app env** (the Inngest fallback plans there, and the AI Film form reads it to show the length hint and the long-script confirm).
- **Versions are stamped once, at planning** (`quality: "v3"`). Films planned as v1/v2, including in-flight films and retries, keep their exact paths. All v1/v2 tests pass unchanged.
- **Rollback:** unset the switch. New films go back to v2, and v3 films already started finish as v3.

## Status
| Phase | What | Status |
|---|---|---|
| V0 | v3 stamp, `aiFilmQualityVersion`, `AI_FILM_QUALITY_V3` (opt-in) | built |
| C1 | Story engine + exact length + multilingual length reader + form hint + long-script confirm + prompt language | built |
| C2 | Rich FLUX.2 JSON keyframes at 2 MP, clean cutout/plate anchors, max 3 refs | built |
| C3 | Full-length clips, end card overlay (loudness evening deferred, see below) | built |
| C4 | Pruna-native video prompts, the model's own music (`plan.score`), `<d>[Language]` lines | built |
| C5 | Speed (High) / quality (Ultra) mode, turbo always, cost tracking | built |
| C6 | Scene-clip experiment (flag) | later |
| C7 | Full verification + owner checks + deploy | after C3–C5 |

v3 is complete for an owner test on dev (V0, C1–C5). Turn it on in prod only after the dev check in C7.

## What batch 2 does (v3 films only)
- **C3, full clips:**
  - Every clip plays the whole length Replicate returned, with no word-trims, no tail cut and no freeze. The film is the planned length plus the model's small tail (owner: close to the target is fine).
  - 3-frame audio fades at cuts.
  - The hook card, message cards, and the **end card overlaid on the final clip's last 2.5s**: a bottom gradient keeps the picture visible, large text sits above the caption band, and it rises in gently.
  - No library score.
- **C4, prompts** (`lib/ai-film/v3-video.ts`), in Pruna's own example style:
  1. "Use the provided image as the exact first frame."
  2. References by position ("Bones is the character from the first image").
  3. The chained action.
  4. `Name, voice, says, delivery: <d>[Language] line</d>`. The code inserts the exact checked line.
  5. "Shoot it as one continuous … shot, in a … style".
  6. Sound design.
  7. Music: the plan's single `score`, repeated in every clip so the music stays consistent; with music off, "No music, just the natural sound of the scene".
  - Removed: "No background music", "keep identical", "mouth moves in exact sync" and similar rules.
  - Expressive only adds stronger delivery words.
- **C5, mode:**
  - High is `speed` on both models. Ultra is `quality` on p-video-2-pro and `speed` on the reference model (it has no quality mode), then the usual 1080p upscale.
  - `AI_FILM_VIDEO_MODE` (cost|speed|quality) overrides it for testing.
  - The upsampler is `turbo` for every v3 shot.
  - **Cost tracking (reporting only, credits unchanged):** clips record `providerMode` speed/quality; prices `768p-quality` $0.075 and `1080p-quality` $0.095; reference images at speed are priced at $0.01.

**Deliberately not done:**
- **Loudness evening between clips.** It needs each clip's audio measured. Lambda's headless Chrome has no reliable AAC decoding, Workers have no ffmpeg, and the mastering service isn't known to be deployed. Guessing gains could make it worse.
  - What helps instead: one score description in every clip, consistent sound sentences, and the short fades.
  - The real fix: deploy the existing `services/audio-mastering` and run a final-film loudness pass. Owner decision.
- **Location and object images sent to the video model.** They're used in the keyframe (the first frame already carries the look). Sending them would move every reference-free shot onto the reference model, which has no quality mode, so Ultra couldn't use quality. User references still go to the video model as before.

## What batch 1 does (v3 films only)
- **Length:** the shots always sum to exactly the picked 30/60/90 (or Auto), in whole seconds of 5–14 (a 15s request only returns ~14.4s).
  - Short scripts are developed by the story writer.
  - Long scripts are fitted to the length.
  - Too few shots are split into reaction beats; too many have middle silent beats dropped.
  - Planning never fails: if a model call fails, it falls back to a plan from the story, then to the deterministic plan, both exact.
- **Story writer** (`lib/ai-film/v3-plan.ts`, pass 1):
  - **A brief prompt** is developed into hook → escalation → climax → strong ending, with invented dialogue, actions and reactions true to the premise.
  - **A script** keeps the user's lines word for word and is tightened only if it can't fit (`story.condensed`).
  - **Speech** fills about 45–65% of the time, with lines of at most 18 words.
  - **It also writes:** the cast (fixed looks and voices), locations, props, the mood, one `score` description (used by C4), and the hook/end/on-screen texts.
- **Language:** if the prompt asks for a language, or writes its dialogue in one, the film speaks it; otherwise the picker's. It's stored as `plan.language` and used for shots, line checks and captions.
- **Shot planner** (pass 2): one line per shot, word for word. Each shot gets a structured FLUX.2 `keyframe` (scene, subjects with wardrobe/expression/pose/position, dense background, lighting, palette, mood, style, composition, camera with lens/f-number/ISO), "grand and rich, never minimal".
- **Keyframes:**
  - Sent as JSON (with the reference images named "image N" and the style's direction) at **2 MP**.
  - The generic wrapper ("leave room for captions", "bright, vivid") is not used.
  - Same image models (Pro for High, Max for Ultra), same safety fallbacks.
- **Anchors:** characters are drawn as single full-body cutouts on plain grey; locations as rich, lived-in plates; objects as studio cutouts. At most 3 references per keyframe.
- **Form** (only when the app has the switch on):
  - "Your prompt asks for 90s, but 30s is picked. Use 90s".
  - A confirm before generating when the dialogue runs more than 10% over the picked length: "Fit into 60s" or "Make it 90s".
  - v2's "may end early" hint is hidden.
- **Auto length** reads lengths in many languages (60 Sekunden, 90 segundos, une minute…) for AI Film only. It ignores story time ("first 2 seconds") and decades ("1990s"), and the longest length wins.

## Deploy for a dev test (batches 1 + 2)
Order matters: the Remotion bundle must know the new end-card overlay before any v3 film renders.
1. `npm run remotion:lambda:deploy-site`
2. `npm run video-executor:deploy`
3. `npm run video-workflow:deploy`
4. Deploy the app.
5. Set `AI_FILM_QUALITY_V3=true` on the dev executor and the dev app.

Optional: `AI_FILM_VIDEO_MODE=cost|speed|quality` to compare modes on one prompt.

## Dev checks
For each prompt, check:
- the film length (the pick plus at most ~2s)
- the story, the dialogue (exact lines, lip sync) and the language
- the keyframes (rich, consistent)
- the music (present and consistent across cuts)
- the end card (overlaid, readable)
- `ai-film:audit`
- **T1** (English horror, 60s)
- **T2** (German drama with references, 60s)
- **T5:** a one-line brief at 90s, e.g. "a cat who becomes mayor". It should be a full 90s story, not a short film.
- **T6:** a long quoted script at 30s. The form shows the long-script confirm, and the film keeps the key lines.
- **T7:** an English picker with a prompt saying "in Spanish". The dialogue should be Spanish.

Look at `ai_film_plan.story` (the screenplay) and `shots[].keyframe` in the database.

## Tests
- `npm run test:ai-film-v3`: 25 tests.
- The v3 cases in `npm run test:ai-modes` (shot generation, workflow).
- `npm run test:ai-film-render`: a real render, including the v3 full clip, the end-card overlay, and sound continuing under it.

The AI suites went from 149 to 176 tests, with the same 7 old UI-markup failures as main. Billing (68), video, audio, render and tooling suites all pass.

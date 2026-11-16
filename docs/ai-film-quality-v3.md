# AI Film quality v3: runbook

The plans are in `~/.claude/plans/ai-film-quality-v3.md` (C1–C7) and `~/.claude/plans/ai-film-quality-d.md` (D1–D7), and v2's runbook is `docs/ai-film-quality-v2.md`. This covers AI Film only. Other modes, credits and the database are unchanged.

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
| C5 | Speed (High) / quality (Ultra) mode, turbo upsampler, cost tracking | built |
| C6 | Scene-clip experiment (flag) | replaced by D1 |
| D1 | Scene clips: ~1 clip per 10s, 8–14s, 0–3 line exchange, never cut or drop a line, directed prompt for every clip | built |
| D2 | Identity lock: chained keyframes, FLUX 2 Max, an anchor for every recurring character (max 8), one film look | built |
| D3 | Story size: places by length, cast up to 6, timed sections → clips, no meta text in the story | built |
| D4 | Motion line in every clip prompt; camera/sound stated once; production notes stripped from action | built |
| D5 | Native 1080p clips | not built: owner kept High at speed @768p, Ultra at quality + upscale |
| D6 | Readable frames: ≤ 2 detailed people (extras folded into the background), quality line, FLUX 2 Max | built |
| D7 | Keyframe vision QA | later, if needed |
| C7 | Full verification + owner checks + deploy | next |

v3 is ready for an owner test on dev (V0, C1–C5, D1–D3). Turn it on in prod only after the dev check in C7.

## What the D batch does (v3 films only)
- **D1, scene clips** (`lib/ai-film/v3-plan.ts`, `v3-timing.ts`):
  - **Story writer:** about one beat per 10s (30s → 3, 60s → 6, 90s → 9). Each beat is a mini-scene: an opening action, 0–3 lines, and a visible reaction.
  - **Clip planner:** one clip per beat. Each clip is one continuous shot of 8–14s carrying the whole exchange, with several speakers allowed. The planner writes `opening`, `lines[]` (each with speaker, delivery and action) and `closing`. `dialogue` is kept as `lines[0]` for older readers.
  - **Lines are never cut mid-sentence.**
    - A clip whose lines can't fit 14s splits at a line break.
    - A single over-long line splits into two lines by the same speaker.
    - Too many clips merge with neighbours in the same place. Too few gain a silent reaction clip.
  - **Length:** the exact target when possible. To keep lines whole, a film may run up to +20% (at least +5s; 30s → up to 36s).
  - **The user's own scene count is kept exactly, but only when the brief gives one.** That's a phrase ("6 scenes", "in six clips", "a 3-scene story", "4 Szenen"), scene labels ("Scene 1 … Scene 4"), or 2+ timed sections ("0–10 seconds: …").
    - It's kept within what the length allows (every clip is 5–14s): 30s holds 3–6 scenes, 60s 5–12, 90s 7–18. Asking for 10 scenes at 30s gives 6.
    - Both planner passes are told "EXACTLY N", and the deterministic step never merges or drops a scene to fit the default count.
    - Too few clips back from the planner: a clip with 2+ lines splits at a line break, else a reaction clip is added.
    - The one exception: a single scene whose lines alone need more than 14s (the video model's limit) becomes two clips.
    - "6 scenes" is not treated as six objects to draw.
    - Without a count in the brief, the default applies: about one clip per 10s.
  - **No line is ever dropped or interrupted** (owner, 2026-11-16). Beyond that allowance the film simply runs longer, and each clip gets the time its lines need (still 5–14s). The story writer's word budget normally keeps it within the allowance. For a user's own long script, the form's long-script confirm lets them choose first.
  - **Prompt format** (`lib/ai-film/v3-video.ts`, owner 2026-11-16: one format, no env switch): every v3 clip uses Pruna's timed **directed** format with the **turbo** upsampler (owner 2026-11-16). It runs: "0.0–0.8 seconds: opening…", each line as `Name, voice, says, delivery: <d>[Language] line</d>` plus its action, then the reaction, then camera, motion priority, visual consistency, sound design and music. The times are computed from how long each line takes to say.
  - **Line check:** the clip's whole exchange, in order (60% match, one re-roll as before). The script pack voiceover joins all of a clip's lines.
- **D2, identity and look:**
  - **Chained keyframes:** first frames are drawn one after another (step ids unchanged).
    - Same place as the previous clip, or no place given: image 1 is the previous frame, with an "edit from image 1" instruction. The location plate is skipped.
    - New place: the location plate plus the film's first frame as a style reference.
    - Up to 4 references per keyframe. A missing frame never breaks the film; that clip is drawn without the chain.
  - **FLUX 2 Max** for v3 keyframes and anchors on both tiers. Older plans keep Pro for High and Max for Ultra.
  - **Anchors:** every recurring character first, never capped out by a place or object, then places, then objects, up to 8 images. They're drawn two at a time to stay inside the 10-minute prepare step. v2 keeps its cap of 4.
  - **One look:** the story writer picks `plan.look` (style, palette, lens, light). It's used word for word as every keyframe's `style` and in anchor prompts.
- **D3, story size and shape:**
  - Places: 30s → 1, 60s → up to 2, 90s → up to 3.
  - Cast: every character who is seen or heard, including late reveals, up to 6.
  - Timed sections in a brief ("0–7 seconds…") become one beat each.
  - Production notes (subtitles, durations, style, format) are never copied into actions or lines.
  - Each keyframe describes at most 2 people in detail; anyone else appears briefly in the background.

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
  - The upsampler is `turbo` for every v3 clip (owner 2026-11-16). It may reword the prompt; the line check after each clip catches a changed line and re-rolls once. Never `max` (it timed out in Pruna's examples). There's no env override.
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

## What D4 and D6 add (v3 films only)
- **D4, motion and clean prompts:**
  - Every clip prompt carries one positive motion line: "Lively, natural movement throughout: full-body gestures, expressive faces, the characters keep reacting and moving between lines." In the directed format it's the "Motion priority" section.
  - Camera and sound are stated once, by the builder. "Camera: …" or "Sound: …" sentences inside a shot's action are left out.
  - Production notes are removed from the story and the clip text, so they never reach a frame or a clip:
    - subtitle and caption instructions
    - "Duration: 7 seconds"
    - camera, sound, music and style lines
  - A timecode prefix such as "0–7 seconds:" is dropped, and the story after it stays.
- **D6, readable frames:**
  - Each first frame keeps at most 2 detailed subjects. Anyone else is still in the frame, as a brief "also present, further back" mention in the background.
  - Every v3 frame has `image_quality`: "ultra-detailed and razor sharp, well exposed, one clear subject in focus, cinematic depth" (the parrot still's line).

## Deploy for a dev test (batches 1 + 2)
Order matters: the Remotion bundle must know the new end-card overlay before any v3 film renders.
1. `npm run remotion:lambda:deploy-site`
2. `npm run video-executor:deploy`
3. `npm run video-workflow:deploy`
4. Deploy the app.
5. Set `AI_FILM_QUALITY_V3=true` on the dev executor and the dev app.

The only switch is `AI_FILM_QUALITY_V3`; there are no other v3 env settings.

D-batch re-test: the same three prompts (Behind the Closet 30s, Forty-Three Unsent 30s, Mayor Whiskers 60s). Compare side by side:
- the number and length of clips (30s → ~3 clips of ~10s)
- every line whole (no "…")
- Emma and Mr. Bell keeping one face
- the cat keeping its color
- no subtitle or duration text in the story

Note: keyframes now run one after another, so the imaging stage takes longer (about 30–60s per clip, with fewer clips).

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
- `npm run test:ai-film-v3`: 41 tests (D1 planner, never-cut, count, safety net, timing, split/merge, chain, anchors, story, prompt styles).
- The v3 cases in `npm run test:ai-modes` (shot generation, workflow).
- `npm run test:ai-film-render`: a real render, including the v3 full clip, the end-card overlay, and sound continuing under it.

The AI suites went from 149 to 176 tests (batch 2), then 192 (D batch), with the same 7 old UI-markup failures as main. Billing (68), video, audio, render and tooling suites all pass.

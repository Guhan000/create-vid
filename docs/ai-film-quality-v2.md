# AI Film quality v2: runbook

On 2026-11-15, two customers cancelled right after making 60s AI Films. Both films felt "dead". Diagnosis:
- **Fixed shots:** 12 shots of exactly 5s each, because the planner allows one spoken line per shot.
- **Dead air:** about 1.5–3s of model lead-in silence in every clip.
- **No sound bed:** no music and no room tone.
- **Visual drift:** props, rooms and wardrobe change every shot.
- **Weak endings.**
- **check**

The phases below fix these issues **for AI Film only**.

## Guardrails
- **Opt-in at planning time.** `prepareAiFilmPlan` stamps `quality: "v2"` on new plans, and every v2 behaviour checks that stamp (`lib/ai-film/quality.ts`). Films planned earlier, in-flight runs and their retries keep the original path.
- **Kill switch.** Set `AI_FILM_QUALITY_V2=false` on the executor and workflow Workers (Inngest: the app env), and new films are planned the old way. Unset means on.
- **Other modes are unaffected.** Faceless, UGC, 3D Character, Gameplay and AI Clip are untouched. Shared render code only gets optional inputs that default off.
- **No migration and no credit change.** `ai_film_plan` is JSON typed by `lib/ai-film/plan-types.ts`.
- **Natural length (owner decision).** Film length follows the script; 30/60/90 is a target, not an exact cut. Shots are sized to their lines, not a fixed 5s.
- **Music is on by default (owner decision).** A ducked library track goes under the dialogue, and the form has a toggle.
- **Extra reference images are OK (owner decision).** That means one plate per recurring location and one image per key prop.

## Phases
| Phase | What | Status |
|---|---|---|
| A0 | Baseline: audit script, test briefs, kill switch + plan stamp | done |
| A1 | Cut dead air: trim each clip's silent head/tail from the shot's word timings | built (uncommitted) |
| A2 | Sound bed: ducked library score + short audio fades at cuts | built (uncommitted) |
| A3 | Planner v2: script-sized shots, long lines split not cut, structure, emotion + action logic, mood | built (uncommitted) |
| A4 | Text + endings rendered by Remotion: hook, message cards, end card over the frozen last frame | built (uncommitted) |
| A5 | Visual continuity: cast sheets, location plates, object images, fixed looks in every keyframe | built (uncommitted) |
| A6 | Form: music toggle, short-script hint; Expressive vs Natural A/B (owner test) | built (uncommitted) |
| A7 | `ai_film_quality` PostHog event, rollout, win-back re-renders | built (uncommitted) |

**Deploy order** for any phase that changes render props:
1. `npm run remotion:lambda:deploy-site`
2. `npm run video-executor:deploy`
3. `npm run video-workflow:deploy`
4. Merge to `main`.

Test all phases on dev before the prod deploy.

## What A1–A3 change (v2 films only)
### A1: cut dead air
After a dialogue shot is generated, the shot's existing transcription gives word timings.
- The clip plays from 0.3s before the first word to 0.7s after the last word. The final shot keeps 1.5s, and no shot plays shorter than 2.5s (`lib/ai-film/natural-timing.ts`). The window is stored on the scene as `video.playWindow`.
- No usable words means the clip plays untrimmed.
- Sound-only shots are never trimmed.
- The v2 shot prompt also asks the speaker to start within the first second, so there is less lead-in to cut.

The render (`aiFilmNatural`) does three things:
- Each clip starts at its window (`videoTrimStartFrames`).
- The film length is the sum of the windows.
- Captions shift with the trim.

### A2: score
The planner picks a `mood`. `prepareAiFilmPlan` then stores a free library track of that mood on the plan, as `plan.music` (`lib/ai-film/music.ts`), using the existing `R2_PUBLIC_BASE_URL` / `MUSIC_LIBRARY_BASE_URL`.
- The score plays at 0.18 and ducks to 35% under each line, using the play windows (so it works with captions on or off).
- Each clip's own audio fades over 3 frames at cuts.
- **No music when:** `ai_film_settings.music === false` (the form toggle comes in A6), the voice style is Expressive (the model may add its own music), or no public music URL is configured. A missing score never fails a film.

### A3: planner v2
- **Shot sizing.** Each shot is sized to its line using the existing rate of 1.6 words/s − 1.5s, between 5 and 15s.
- **Natural length.** The 30/60/90 pick is a ceiling and the story sets the length. Silent beats shrink first if the plan runs over.
- **Lines are kept whole.** The brief's lines are kept word for word. A line too long for one 15s shot continues in the next shot instead of being cut. (Previously, 5s shots cut lines to about 5 words.)
- **New prompt rules:** a hook in the first 2s, then escalation, then the climax at the end. Emotion and props must fit the moment (no smiling at an emergency; the phone at the ear on a call). Framing varies, and places, outfits and objects are described the same way in every shot.

### A4: on-screen text and endings
The planner fills in three kinds of text:
- `hookText`, only when the brief asks for opening text.
- `endCardText`, only when it asks for closing text.
- A shot's `onScreenText`, for words the viewer must read there (a phone message, a sign).

Image and video models never draw text. Remotion draws all of it:
- The hook uses the existing v2 hook card.
- A message card sits near the top over its shot (`remotion/TextCards.tsx`).
- The end card freezes the last frame for 2.5s, dimmed, with the text centred. The clip's audio is silent during the hold, and the film never ends on black.
- Script fonts load per dialogue language, the same way captions do.

### A5: visual continuity
The planner writes a continuity bible (`cast` with fixed looks, `locations`, `props`), plus which of them each shot shows. At planning time, `prepareAiFilmPlan` draws up to **4** reference images (`plan.anchors`) for whatever appears in 2 or more shots, taking a character, then a place, then an object in turn. Each has its own job key, so a retry doesn't pay twice, and a flagged image is skipped, never fatal.
- **Cast sheets** are drawn only for films without the user's own references and that aren't a next episode. They replace the old single-subject sheet.
- **Keyframes** get the shot's references plus its anchors (at most 4 images), with each image described. The prompt also states the fixed looks of the cast, place and objects in that shot.

Keyframes still run in parallel with unchanged step ids. The chained "previous keyframe" idea was dropped: location plates give the same consistency without making keyframes run one at a time.

### A6: form
- **Background music On/Off** (default On). It's stored as `ai_film_settings.music` and carried into next episodes.
- **Short-script hint.** With a fixed length, if the quoted dialogue fills under 60% of it, the form says the film may end early and suggests Auto. This works for space-separated languages only.
- **Expressive vs Natural.** Not changed in code. The owner A/B-tests it: generate T1 twice (Natural / Expressive) and compare delivery. Change the default only if Expressive clearly wins.

### A7: quality event
When a v2 film completes, PostHog gets one `ai_film_quality` event. It's sent after the film is saved, never throws, and waits at most 3s. Properties:
- **Lengths:** `film_seconds` vs `target_seconds`, `shots`, `dialogue_shots`, `trimmed_shots`.
- **Speech:** `lead_in_cut_seconds`, `speech_seconds`, `speech_coverage_pct`, `longest_quiet_seconds`.
- **What the film used:** `music`, `mood`, `hook_text`, `end_card`, `message_cards`, `anchors`, `cast`, `locations`, `props`.
- **Settings:** `voice_style`, `language`, `references`.

Suggested insight: weekly median `speech_coverage_pct` and `longest_quiet_seconds`. Compare it with AI Film churn and repeat generations.

### Rollout
1. Deploy to dev in the order below, then generate T1–T4. Run `npm run ai-film:audit -- <url>` on each and watch them.
2. Check PostHog dev for `ai_film_quality` events.
3. Prod: deploy in the same order, then merge. `AI_FILM_QUALITY_V2` is unset, which means on.
4. If anything looks wrong, set `AI_FILM_QUALITY_V2=false` on the executor (and the app env for Inngest). New films then plan the old way, and films already planned v2 keep v2.
5. Win-back: re-render the two churned customers' prompts on prod. Only after you've watched them and they're clearly better, send each customer their own film with a short note.

### Deploy (A1, A2 and A4 change render props, so order matters)
1. **Remotion site first** (`npm run remotion:lambda:deploy-site`). The new optional props are ignored by other modes. An old bundle would ignore the trim, and v2 films would then play their lead-ins.
2. `npm run video-executor:deploy`
3. `npm run video-workflow:deploy`
4. Merge to `main` (app/Inngest).

### Dev checks before prod
- `npm run test:ai-film-quality`, `npm run test:ai-modes`, and `npm run test:ai-film-render`. The last one is a real Chromium + FFmpeg render that checks the trim, the message card, the dimmed end card and the silent hold.
- Generate T1–T4 on dev, then run `npm run ai-film:audit -- <film url>` on each. Expect dead air ≤ 20% and no silent shot openings. T1/T2 should have a score under the lines; T4 has music too unless the score is switched off.
- Watch at least one film end to end. Lines should be complete (T2's long German lines are not cut), the cuts snappy, and the ending on the climax.

## Audit
```bash
npm run ai-film:audit -- path/or/url.mp4 [more.mp4] [--json]
```
The audit uses ffmpeg locally. It makes no provider calls and uploads nothing. Exit code 1 means a film missed a target.

| Target | Limit |
|---|---|
| Dead air (silence ≥ 0.5s below −35 dB) | ≤ 20% |
| Longest silence | ≤ 2.5s |
| Shots opening on ≥ 1s of silence | ≤ 1/3 |
| Shots the same length (±0.15s) | ≤ 60% |
| Loudness range | ≤ 11 LU |
| Integrated loudness | −18 … −11 LUFS |
| Black ending (small end-card text counts as black) | ≤ 2.5s |

Shot cuts come from scene detection, so treat the shot count as approximate. Dark footage can hide a cut, and fast motion inside a shot can add one.

### Baseline (the two churned films, 2026-11-15)
| Metric | Film 1 (English, horror call) | Film 2 (German, 3D drama, 3 refs) |
|---|---|---|
| Dead air | **37%** | **64%** |
| Longest silence | **3.7s** | **5.62s** |
| Shots opening on silence | 13% | **69%** |
| Same-length shots | 53% (all 12 planned shots were 5s; detection is noisy on dark footage) | **69%** |
| Loudness range | **16.4 LU** | **18.6 LU** |
| Integrated | −13.7 LUFS | −17.0 LUFS |
| Black ending | 0s | **6.17s** |
| Targets missed | 3 of 7 | 6 of 7 |

## Test briefs (owner runs these on dev after each render-affecting phase)
These are written for testing and are not customer prompts. Run each one, then audit the result and watch it.

**T1: English horror call, 60s, Dialogue, no references, Cinematic style.**
> A late-night radio host, Dana, takes a call from a listener named Theo. Dana: "You're live, Theo. What kept you up tonight?" Theo: "Someone keeps calling my phone from your studio." Dana: "That's impossible, I'm alone here." Theo: "Then who's standing behind you?" Dana slowly turns. The studio door is open. Theo, whispering: "Don't look at the window." The lights flicker and the call cuts to static.

**T2: German 3D drama, 60s, Dialogue, 3 character references, 3D Animated style.**
> Teil 1 einer Miniserie. Jonas, Clara und ihre Tante Ilse am Esstisch. Ein alter goldener Ring liegt in einer kleinen roten Schachtel zwischen ihnen. Ilse: „Eure Oma wollte, dass ihr ihn euch teilt.“ Clara: „Teilen? Sie hat ihn mir versprochen.“ Jonas schiebt die Schachtel zu sich. Jonas: „Davon hat sie mir nie etwas gesagt.“ Später liest Clara auf dem Handy eine Nachricht von Ilse: „Ich weiß, wer den Ring wirklich bekommen soll.“ Clara erstarrt. Im Flur öffnet Ilse leise die Schachtel – sie ist leer. Schnitt auf Schwarz. Text: „Wer hat den Ring? Kommentiert für Teil 2.“

**T3: Short script on a long target, 60s, Dialogue, no references.**
> A barista slides a coffee to a regular customer. Barista: "Same as always?" Customer: "Today, make it two." Barista: "Who's the second one for?" Customer smiles at the door as it opens.

This one checks that a sparse script gets a natural, shorter film or intentional silent beats, not stretched dead air.

**T4: Ambient, 30s, Ambient sound, no references.**
> A lighthouse keeper's orange cat watches a storm roll in over the sea at dusk, then curls up beside the warm lamp as rain hits the glass.

This is the regression check for sound-only films: no stray voices, and no music when the toggle is off.

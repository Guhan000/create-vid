# AI Film quality v2: runbook

On 2026-11-15, two customers cancelled right after making 60s AI Films. Both films felt "dead". Diagnosis:
- **Fixed shots:** 12 shots of exactly 5s each, because the planner allows one spoken line per shot.
- **Dead air:** about 1.5–3s of model lead-in silence in every clip.
- **No sound bed:** no music and no room tone.
- **Visual drift:** props, rooms and wardrobe change every shot.
- **Weak endings.**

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
| A1 | Cut dead air: trim each clip's silent head/tail from the shot's word timings | — |
| A2 | Sound bed: ducked music, audio fades and early sound at cuts | — |
| A3 | Planner v2: script-sized shots, merged/split lines, structure, emotion + action logic | — |
| A4 | Text + endings rendered by Remotion: hook, message cards, end card over the last frame | — |
| A5 | Visual continuity: location plates, prop images, wardrobe lock, chained keyframes | — |
| A6 | Form: script-length hint, music toggle; Expressive vs Natural A/B | — |
| A7 | Quality metrics to PostHog, rollout, win-back re-renders | — |

**Deploy order** for any phase that changes render props:
1. `npm run remotion:lambda:deploy-site`
2. `npm run video-executor:deploy`
3. `npm run video-workflow:deploy`
4. Merge to `main`.

Test all phases on dev before the prod deploy.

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

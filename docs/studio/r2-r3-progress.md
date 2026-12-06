# Studio R2a, R2b and R3: progress log

Plan: `docs/studio/r2-r3-plan.md` (approved with every default, D1–D18). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r2-r3` (from `revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| A1 | done | 863b1a0 | Template library: 10 Remotion templates, catalog and props checks (`lib/engine/templates.ts`), dark/light/bold themes, template cards in the EDL, preview compositions |
| A2 | done | 7e6d17c | Animated stills: `source: "still"` with `motion` (push in, pull out, pans, parallax); the image is planned as an asset (cast references or text, at the video's shape); parallax cut-out (mock-only until the model is confirmed); Remotion still layer; still motions preview |
| A3 | done | 25c586d | Stock footage: Pexels then Pixabay search and scoring ported to a Worker-safe `lib/engine/stock.ts` (plain fetch), `beat.stock = { query, orientation }`, a new `stock` step before prepare that streams the chosen clip into R2, `STOCK_MODE=mock\|live` + `PEXELS_API_KEY`/`PIXABAY_API_KEY` engine settings, nothing found → animated still with a plan note, short clips loop in Remotion |
| A4 | done | cd45f97 | Planner picks the clip type: `lib/engine/clip-types.ts` (format mix, Visuals wins, speaking faces are AI video, stock never shows the cast); story pass gets the types, rules and the graphics catalog and returns `clipType`, `stockQuery`, `motion`, `graphic` and a graphics theme; code turns scenes into still, stock and graphic clips; new formats Explainer and Motion graphics; new looks 2D cartoon, Storybook, Comic (D5); Visuals read from `style_lock.visuals` |
| A5 | done | 5287154 | Engine and assembly: a still's picture (and its confirmed cut-out) gets its own credit hold, settled when made and refunded when not; stills, stock and graphics shots are marked ready (or failed); a still with no picture stops assembly like a missing clip; the EDL gets stills (with the cut-out layer) and stock; the estimate (`planCredits`, `pendingCredits`) counts only jobs that really run |
| A6 | done | e757b60 | Create box: Visuals pill (Auto · AI video · Animated stills · Graphics & stock) and the new formats and looks; Make page: each clip card shows its type with **Change to…** (saved at once so the credits update), a camera-move menu for stills, the search words for stock, the words of a graphic; `OptionMenu` moved to its own component; Lab shows each video's clip mix |
| A7 | done | dab27e1 | `npm run build` passes. Tests: credits by clip type (graphics and stock only assembly, stills add image credits) on top of A1–A6's (template props, sources per format, Visuals wins, dialogue never on a still, stock → still, parallax fallback, mixed EDL); runbook: stock keys, `STOCK_MODE`, the cut-out model, redeploying only the Studio Remotion site |
| B1 | done | 7665d3b | Preset catalog `lib/studio/presets.ts`: the 9 presets (D6) with name, line, icon name, gradient cover (D8), inputs (text with an example, photo with its consent line, chips), defaults (format, look, length, aspect, tier, captions, music mood, visuals, voice), a planner recipe and a series hook; `visiblePresets` applies `studio_presets` rows (D7); tests in `tests/engine/presets.test.mjs` |
| B2 | done | ee36932 | `CreateBrief` gains `presetId` and `presetInputs`; `checkBrief` checks them against the preset (text, own photo with consent, chips) and fills untouched settings from its defaults; a preset on Best drops to Better below Pro; hidden presets are refused; the project saves `source_preset` and the chips, mood and voice in `style_lock`; the planner gets the recipe in both passes, the preset's mood wins and voice "none" plans a silent video |
| B3 | done | 8cc0cc8 | Screens: `/presets` grid of preset cards (gradient cover, line, credits from B4) replacing the empty state, `?preset=<id>` opens a sheet; Home preset shelf under the Create box, and the Presets chip scrolls to it; preset sheet (fields, photo upload with the consent box, Settings folded, **Make it** to the Plan screen); **Make another** on a finished preset video's Make page. **Make it a series** waits for R3 |
| B4 | done | cf336f7 | "From N credits" on every preset card and in the sheet: `lib/studio/preset-credits.ts` runs the preset's defaults through the planner without the model and the Plan screen's estimate (`planCredits`), at the tier the user gets (Best drops to Better below Pro), cached per preset and tier; tests check it equals the Plan screen for each preset |
| B5 | done | 86f8d71 | Tests: every preset gives a valid plan with the mock planner shaped by its defaults (length, mood, clip types, silent split-screen), every recipe reaches both planner passes; with B1–B4's tests (inputs and own photo, consent, tier fallback, hidden presets, from-credits). `npm run build` passes |
| C1 | done | (this commit) | Migration `0005_r3_cast_series.sql` (columns only, no rebuild) with schema and snapshot: `studio_cast` gains look, headshot, full body, voice sample, source, saved, consent, archived, origin episode, status and error; `studio_episodes` gains summary. `lib/studio/characters.ts`: form checks (D12 consent, own uploads), library list, edit, archive, the job's result, **Save character** from a video (D13). New `tests/db/schema.test.mjs` checks migrations, schema and snapshot match |
| C2 | | | |
| C3 | | | |
| C4 | | | |
| C5 | | | |
| C6 | | | |
| C7 | | | |

## Decisions made in the run

- **A1 theme per video:** the plan carries `graphics: { theme, color? }`. A template's own `theme` is read only when the plan has none (the first one wins), so every graphic in a video matches. `bold` colors come from a fixed set of 7 (`BOLD_COLORS`); an unknown color falls back to blue.
- **A1 template props:** text over a template's limit is refused, not cut, so the beat becomes a title card with a plan note (as the plan says). Numbers written as text ("1,200") are read. A suffix that starts with a letter is shown with a space ("2.5 million"), a symbol without ("92%").
- **A1 split-screen counter as a full clip:** 1 or 2 panels (label + number, counting up) and an optional caption. The overlay version is unchanged.
- **A1 kinetic text:** the EDL gives the kinetic card the narration words spoken over it, so the words appear with the voice; with no narration the words are spread over the first 70% of the clip. Captions are left out over kinetic text so the words aren't shown twice.
- **A1 older plans:** a `template` beat with no `template` field still draws the old title card from its title overlay.
- **A2 still image:** a still beat's image is stored in `refs.firstFrame` and its cut-out in a new `refs.cutout`, so the existing asset and key plumbing carries them. An image made in an earlier run is kept on the next run.
- **A2 cut-out model (D4):** the catalog has a `background-removal` image model on Replicate with a placeholder id (`to-confirm/background-removal`, $0.005 placeholder price). `cutoutReady()` is false while the id is a placeholder, and the engine plans cut-outs only in mock mode or once it is confirmed. The Replicate adapter has no input builder for it yet, so even a misconfigured live call is refused before it is sent. Until then parallax stills render as a push-in.
- **A2 still prompt:** the still uses the first-frame JSON prompt with a still-specific composition ("the key moment… room around the edges for a slow camera move"), drawn at the video's own shape (image models take 4:5 too).
- **A3 when stock runs:** stock clips are searched and copied in their own steps before `prepare`, so a clip that becomes a still is priced and planned as a still in the same run. Steps run one after another so one video never uses the same stock clip twice. A later run keeps a clip it already has.
- **A3 queries:** the planner's query first, then keywords from the clip's summary, narration and prompt, then from the title (at most 3, Classic's keyword rules). Each query tries Pexels, then Pixabay; a site that errors (down, bad key) is skipped, not retried. Nothing found, or a copy that fails → the clip becomes a push-in still with a plan note ("Clip 3 is an animated still: no stock clip matched …").
- **A3 shape:** a clip of the wrong shape is never picked (cropping 16:9 into 9:16 loses most of it), Classic's rule kept strictly. Stock sound is muted (narration and music carry it). A clip shorter than its slot loops (Remotion `Loop`); a longer one is cut.
- **A3 settings:** `STOCK_MODE=live` searches for real; with no key set it finds nothing, so stock clips become stills. Any other value (or none) is the mock: the fixture `clip.mp4`, 10 s.
- **A3 credit line:** the plan keeps the clip's page, site and author (`stock.sourceUrl`, `provider`, `author`) for a later credits list; nothing shows it yet.
- **A4 who decides:** the planner suggests a type per scene; code settles it (`settleClipType`): a scene with a dialogue line is always AI video; the user's Visuals choice limits the types (AI video / Animated stills / Graphics & stock); on Auto the format does (Drama, Clip: AI video; Narrated: stills, AI video, graphics; Explainer: stock, graphics; Motion graphics: graphics; Auto, Episode, Long film: any). A type outside what's allowed becomes the format's usual one.
- **A4 stock and the cast:** a stock pick with cast in it becomes a still where stills are allowed (stock is someone else's footage); with Graphics & stock it stays stock and the cast is dropped from that clip.
- **A4 rhythm without the model (mock planner):** Narrated: AI video for every third clip from the first, stills between; Explainer and Graphics & stock: a title graphic first, then stock and kinetic-text graphics in turn; Motion graphics: a title, then kinetic text of each part.
- **A4 clip lengths:** AI video scenes next to each other are grouped into model-sized clips as before. A still or stock scene over 12 s is cut into pieces of about 8 s (each still piece gets the next camera move). Graphics are never cut. A lone AI scene shorter than the model's minimum, with no lines, becomes a still where stills are allowed, instead of being stretched.
- **A4 Visuals storage:** the Create box's Visuals goes in `studio_projects.style_lock.visuals` (no schema change, like `format` and `music`); the planner reads it. The pill itself comes in A6.
- **A4 new formats:** Explainer and Motion graphics are single videos (project format `clip`), with default music Inspirational and Action. Motion graphics is not forced silent; the preset (B1) asks for no voice.
- **A5 what costs what (D18):** a still's picture is held at its image price (FLUX.2 Pro, or FLUX.2 Pro Edit with cast references) and settled when it exists; stock and graphics hold nothing beyond the assembly's per-second overhead. Cast references and first frames stay inside the overhead, as in R1. The cut-out is billed only once the real model is confirmed; the mock cut-out runs free.
- **A5 estimate:** the Make page's number runs the same asset planning as the engine, so it equals what a run holds; a still made in an earlier run costs nothing again.
- **A5 a failed still:** its hold is refunded, its shot is marked failed and the video isn't put together (the same rule as a missing AI clip), so a placeholder never ships. Running again makes only what's missing.
- **A5 intended change:** a graphic (template) shot is now marked ready after the assets step instead of staying "planned"; the R1 engine test's expectation was changed to match.
- **A6 Change to…:** switching a clip's type saves the plan right away (so the credit total on the page is the server's), and the clip is made again. A clip where someone speaks can't leave AI video (the option is locked with the reason). Back to AI video, the clip's length is kept within what the model makes and it gets one shot from its summary to start from.
- **A6 graphic fields:** the page edits the words of a graphic (its text fields, a list one line per item); numbers stay as the planner set them. The server checks the edited graphic like a plan's and refuses one that doesn't fit, with the reason.
- **A6 stock search:** new search words drop the clip found before; the next run searches again (free).
- **A6 shared menu:** the Create box's `OptionMenu` moved, unchanged, to `app/(app)/_components/OptionMenu.tsx` so the Make page uses the same menu.
- **B1 icons:** presets name their icon as a string (`paw-print`, `lightning`…) so `lib/studio/presets.ts` stays pure for the engine and the browser; the UI maps names to Phosphor fill icons.
- **B1 voice:** presets carry an optional `voice` default: `narrator` (Narrated story, Explainer) or `none` (Split-screen motivation, which has no voice at all).
- **B1 pet consent:** the pet preset's photo uses "This is my pet, or I have the owner's permission." instead of the D12 person line, which reads oddly for a pet. Every photo of a person uses the D12 line.
- **B1 pet text:** the pet preset's text field (name and extras) is optional; empty, the brief becomes "My pet starring in a <genre> movie moment".
- **B1 split-screen:** "templates only" is the Motion graphics format with Visuals on Auto (graphics only), not the Graphics & stock pill, which would allow stock.
- **B2 storage:** the preset's chips, its music mood and its voice live in `studio_projects.style_lock` (`preset`, `musicMood`, `voice`) next to `source_preset`; no schema change. The recipe itself is built from the code at plan time, so a recipe fix reaches old projects too.
- **B2 photo:** a preset uses only its own photo field (not the Create box's images); it becomes the first cast member's photo through the existing `castPhotos`.
- **B2 "untouched":** the preset sheet sends only the settings the user changed; anything missing or invalid takes the preset's default. Only a tier the preset chose falls back to Better; a tier the user picked is checked by `tierBlocked` as before.
- **B3 Library:** Studio videos in the Library open their Make page, so **Make another** lives there (on the finished video, next to Download and Schedule) rather than as a second button on each Library tile.
- **B3 Home shelf:** the old placeholder shelf (`PRESET_CARDS` with Classic showcase clips) is replaced by the 9 presets with gradient covers (D8); a card opens the preset sheet instead of filling the Create box.
- **B3 sheet settings:** Look, Length (15 to 90 s), Shape, Model, Captions, Visuals and Music, folded under "Settings". The format stays the preset's. Locked models show the lock as in the Create box.
- **B4 estimate:** "from" is the code-built plan's credits (no model call, $0), with the photo counted for the pet preset. A live plan can pick a different mix of clips, so its number on the Plan screen can differ a little; the card says "from" and the Plan screen always shows the real number before anything is spent (D9).
- **C1 extra columns:** `studio_cast` also gets `status` (ready, making, failed) and `error` for the character job, beyond the plan's list, so the library can show "Making…" and a failure. No CHECKs, like `studio_episodes`: a CHECK would rebuild the table; `lib/studio/characters.ts` validates.
- **C1 Save character:** a character from a video is written to `studio_cast` only when the user clicks **Save character** (saved = 1), rather than stored hidden for every video. Saving twice returns the same character. Its consent stays 0: only the library's upload form records the D12 box.
- **C1 "used in N videos":** counted from plans whose cast carries the character's `savedId` (C3 writes it).
- **A1 tests:** pure R2a tests live in a new `tests/engine/clips.test.mjs`, added to `npm run test:studio-engine`.

## Things the owner must do

- Look at the templates in Remotion Studio (`npm run remotion:studio`): `StudioTemplate-<id>` (each template) and `StudioTemplates-all-dark|light|bold|16x9` (all ten in a row). The cloud run could not render stills: Chromium in the sandbox can't load Google Fonts through the network proxy.
- Confirm the background-removal model (id and price) for parallax, then set it in `IMAGE_MODELS["background-removal"]` in `lib/providers/catalog.ts` and add its input to the Replicate adapter. Until then parallax stills are a push-in in live runs.
- Look at the still motions in Remotion Studio: `StudioStills-9x16`.
- For real stock footage: set `STOCK_MODE=live` and `PEXELS_API_KEY` and/or `PIXABAY_API_KEY` on the dev engine, then redeploy it (commands in the checklist at the end).

## Known gaps

- The Create box and Make page changes were type-checked, linted and their rules tested, but not opened in a browser in this run.
- Stock clips were tested with the mock and a fake Pexels/Pixabay; no real search ran (no keys in the cloud run).
- Templates were type-checked and tested through the EDL, but not looked at as rendered frames in this run (see above).

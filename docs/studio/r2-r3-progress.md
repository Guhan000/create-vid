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
| C1 | done | 51e0d4f | Migration `0005_r3_cast_series.sql` (columns only, no rebuild) with schema and snapshot: `studio_cast` gains look, headshot, full body, voice sample, source, saved, consent, archived, origin episode, status and error; `studio_episodes` gains summary. `lib/studio/characters.ts`: form checks (D12 consent, own uploads), library list, edit, archive, the job's result, **Save character** from a video (D13). New `tests/db/schema.test.mjs` checks migrations, schema and snapshot match |
| C2 | done | 4bdeae4 | Characters tab in the Library (Videos / Characters): face, name, voice with a play button, "used in N videos", edit, make again, archive and restore. New character from 1 to 4 photos with consent, or a described look, plus a catalog voice with previews; the price is shown first. Engine job (`lib/engine/character-job.ts`, `POST /characters/start`) makes a headshot, a full body and a voice sample under one credit hold, settled at the end or refunded. **Save character** on a finished video's cast list |
| C3 | done | 73775f0 | Cast pill in the Create box (pick up to 4 saved characters, with faces); the brief carries `castIds` (checked, stored in `style_lock.cast`; the server keeps only the user's own ready characters); the planner is told to keep their exact names and looks and may add others; code makes each one the matching cast member (or adds it, on screen) with its `savedId`; `savedCastRefs` gives them the library photo, headshot, full body, voice and sample, so no new sheet or sample is made |
| C4 | done | 04ab876 | **Make it a series** on a finished video opens a setup sheet filled in from it (title, episode length, shape, cast, the bible draft from the planner on the engine (`POST /series/draft`, code draft at $0 in mock), release plan, the Previously on switch); the project becomes `format = 'series'`, the video stays episode 1 with its summary, its cast is saved to the library (with `savedId` in its plan) and locked in `style_lock.cast`; bible and release plan rows stored (`lib/studio/series.ts`) |
| C5 | done | 04ab876 | `/series` cards (newest finished episode as the cover) replace the empty state; `/series/[id]` tabs Episodes (status, summary, Schedule, **Write episode N** with an optional direction), Bible (editable, version), Cast (faces, voices with play), Schedule (cadence, day, time, US time zone, platforms, next slots). Episode N is planned with the bible, the last summary and final moment, and the open threads (`seriesContext`); the saved cast keep pictures and voices. After an episode is ready the engine writes its summary and updates the bible (`series memory` step). Schedule opens the composer at the next free slot with the series' platforms |
| C6 | done | 04ab876 | "Previously on <series>": a 3 s title card from the last episode's summary at the start of episode 2+, off by default, a switch in the setup sheet and on the Episodes tab (`style_lock.previouslyOn`) |
| C7 | done | (this commit) | Tests (all in `tests/engine/series.test.mjs` and `tests/db/schema.test.mjs`): migration, schema and snapshot match; library CRUD and consent; the character job holds and settles; saved cast reach the plan with pictures and voice; the planner gets the bible and the last ending; the bible update after an episode; release-plan slots in US time zones across DST; Make it a series converts a project and keeps episode 1; a series episode renders end to end in mock with its Previously on card and writes its memory. Runbook §1, §2 and §3.2b updated. `npm run build` passes |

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
- **C2 one hold:** the character job holds the whole price (both pictures and the sample) at the start, like an episode, and settles it when everything was made. If any piece fails, the whole hold is given back and the character is marked failed; pieces that were made are kept on the character, and **Make again** remakes all of it.
- **C2 picture style:** a library character is drawn "photoreal cinematic" (headshot 3:4, full body 9:16). A video restyles it to its own look later, from these references.
- **C2 full body:** from the first photo when there is one, else from the headshot, so the face matches.
- **C2 voices:** the voice list is the ElevenLabs catalog snapshot the app already ships (with its preview clips); no live catalog call.
- **C2 engine:** the character job runs on the existing episode Workflow binding (`kind: "character"`), so no new binding and no `wrangler.jsonc` change. Its images use `renders` rows with no episode, like the voice sample.
- **C2 edits:** changing only the name or nothing costs nothing; a new look remakes the pictures, a new voice remakes only the sample. The app checks the balance before it starts the job; the engine's hold is the real check.
- **C3 storage:** the Cast pill's picks live in `studio_projects.style_lock.cast` (no schema change), so every episode of a project (and a series made from it) plans with them.
- **C3 matching:** a saved character is the story's cast member with the same name or first name ("Mia" is the saved "Mia Stone"); the saved name and look then replace the planner's. One the story left out is added and joins the clips with nobody in them (or the first clip). In mock mode (no model) the picked characters are the cast of every clip.
- **C3 order:** the library wins over an earlier episode's references (carryCast runs first, then `savedCastRefs`). A character with no written look (photos only) keeps the planner's description of it in prompts; its pictures carry the face.
- **C3 voice sample:** the library sample (`…/characters/<id>/voice-<voice>-<run>.mp3`) is reused as the voice reference, so a video makes no new sample for a saved character. Its length is estimated from the sample line (about 10 s).
- **C3 pets and presets:** a preset video can also take `castIds`. Preset #9's pet (and any photo cast member) goes into the library with **Save character** on the finished video's cast list (C2); there is no separate "save straight away" button, to keep one way of saving.
- **C4–C6 in one commit:** the three steps share `lib/studio/series.ts`, `lib/engine/series.ts` and the series screens, so they landed together, with their tests, in one commit (the table lists it for each).
- **C4 who can be saved:** **Make it a series** saves every cast member that has pictures (as **Save character** would); one with none yet is left out (it keeps its look by name through `carryCast`). Saved ones are locked in `style_lock.cast`; the planner takes the first 4 as saved cast (D11 limit per video).
- **C4 one video only:** a project with other episodes can't be turned into a series (it would be unclear which is episode 1). Making a series again returns the same one.
- **C4 bible draft without the engine:** when the engine can't be reached, the sheet uses the code draft (characters and looks from the plan, the places, the mood, the logline and clip summaries, the ending as an open thread), so it still opens.
- **C5 memory on the engine:** after a series episode is ready, a `series memory` Workflow step writes the summary and updates the bible (version + 1) with the planner model when `PLANNER_MODE=live`, else in code. It runs once per episode (an episode with a summary is skipped) and never fails the video. The model may add characters but never rename one or change a look.
- **C5 next episode:** **Write episode N** needs the last episode to be ready (the next one picks up from its ending). It copies episode 1's model, look, shape, captions and language, and the series' episode length. With no direction, the brief is "Episode N of …: continue the story from where the last episode ended."
- **C5 release plan (D15):** time zones offered are the US ones (Eastern, Central, Mountain, Arizona, Pacific, Alaska, Hawaii); default is Once a week, 7:00 PM Eastern. Weekly has no day column, so the day is read back from `next_at` (the first slot); with no day picked it is tomorrow's weekday. A slot within an hour of a post already scheduled for the series is skipped. Schedule passes `at`, `zone` and `platforms` to `/schedule`; the composer pre-picks the platforms that are connected.
- **C6 card:** the "Previously on" card is the title template (kicker "Previously on <series>", the summary's first sentence, cut to 80 characters at a word). It adds 3 s to the video (and its assembly credits).
- **A1 tests:** pure R2a tests live in a new `tests/engine/clips.test.mjs`, added to `npm run test:studio-engine`.

## Things the owner must do

- Look at the templates in Remotion Studio (`npm run remotion:studio`): `StudioTemplate-<id>` (each template) and `StudioTemplates-all-dark|light|bold|16x9` (all ten in a row). The cloud run could not render stills: Chromium in the sandbox can't load Google Fonts through the network proxy.
- Confirm the background-removal model (id and price) for parallax, then set it in `IMAGE_MODELS["background-removal"]` in `lib/providers/catalog.ts` and add its input to the Replicate adapter. Until then parallax stills are a push-in in live runs.
- Look at the still motions in Remotion Studio: `StudioStills-9x16`.
- For real stock footage: set `STOCK_MODE=live` and `PEXELS_API_KEY` and/or `PIXABAY_API_KEY` on the dev engine, then redeploy it (commands in the checklist at the end).
- Apply migration `0005_r3_cast_series.sql` to dev D1 (checklist step 2), then redeploy the engine (step 3): it carries the character job, `POST /series/draft` and the series memory step. No new engine settings.

## Known gaps

- The Create box and Make page changes were type-checked, linted and their rules tested, but not opened in a browser in this run.
- Stock clips were tested with the mock and a fake Pexels/Pixabay; no real search ran (no keys in the cloud run).
- R3 screens (Cast pill, Characters tab, Make it a series sheet, `/series`, `/series/[id]`, the Schedule prefill) were type-checked, linted and built, and their rules tested on an in-memory D1, but not opened in a browser in this run.
- The live planner's bible draft, episode summary and bible update were tested with scripted model replies only (no Atlas key here). The code fallback is what mock mode shows.
- Series posting stays a button (D15): nothing posts automatically. The composer is prefilled; the user still confirms.
- Templates were type-checked and tested through the EDL, but not looked at as rendered frames in this run (see above).

## Verification checklist (for the owner, one stretch)

Run these on your machine. Nothing here was run by the cloud run except step 1's tests.

**1. Pull, install, test**
```bash
git fetch origin && git checkout studio-r2-r3 && git pull
npm install
npx tsc --noEmit -p .
npm run test:studio-engine && npm run test:studio-providers && npm run test:studio-db
npm run build
```

**2. Apply migration 0005 to dev D1** (columns only; 0004 must already be applied)
```bash
npx wrangler d1 migrations list creatvid-dev --remote --config wrangler.studio-dev.jsonc     # shows 0005_r3_cast_series as pending
npx wrangler d1 migrations apply creatvid-dev --remote --config wrangler.studio-dev.jsonc    # same as: npm run studio:db:migrate:dev
npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc \
  --command "select name from pragma_table_info('studio_cast') where name in ('headshot_key','saved','consent','status')"   # 4 rows
```

**3. Engine settings and redeploy** (dev engine only)
```bash
# stock footage keys (free), one or both:
npx wrangler secret put PEXELS_API_KEY  -c wrangler.studio-engine-dev.jsonc
npx wrangler secret put PIXABAY_API_KEY -c wrangler.studio-engine-dev.jsonc
# mock first (everything $0, stock = fixture clip):
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc
# later, live (see runbook §2 for each switch):
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc \
  --var PROVIDER_MODE:live --var PLANNER_MODE:live --var ASSEMBLY_MODE:lambda --var STOCK_MODE:live \
  --var REMOTION_SERVE_URL:<creatvid-studio-dev serve url> --var PROVIDER_MAX_USD_PER_DAY:20
```

**Redeploy the Studio Remotion site** (R2a changed `remotion/studio/`; `creatvid-studio-dev` only, never `creat-vid`, never `npm run remotion:lambda:deploy-site`)
```bash
npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
npx remotion lambda sites ls --region us-east-1      # the Serve URL for REMOTION_SERVE_URL above
```

**4. Look at the graphics and still moves** (no Lambda)
```bash
npm run remotion:studio
```
Open `StudioTemplate-<id>` (each of the 10), `StudioTemplates-all-dark`, `-light`, `-bold`, `-16x9`, and `StudioStills-9x16`.

**5. Mock run (free; engine deployed without live vars)** — `npm run dev`, signed in with a Studio account:
- one video per new format: Explainer, Motion graphics, and Narrated with Visuals = Animated stills; each clip card shows its type and **Change to…** updates the credits
- each of the 9 presets from `/presets` (the card's "from N credits" equals the Plan screen's number at its default length)
- a saved character: Library → Characters → New character; then cast it with the Cast pill in two videos ("Used in 2 videos")
- Make it a series on a finished video → `/series/<id>` → Write episode 2 (turn on "Previously on…" first) → after it is ready, its summary shows and the Bible tab's version goes up → Schedule opens at the next slot
- the full table is in `docs/studio/r1a-runbook.md` §3.2 and §3.2b

**6. A few real runs, when budget allows** (live engine from step 3)
- an Explainer (stock + graphics; almost no provider cost)
- a Narrated story with Animated stills (image credits only)
- one preset on Better
- episode 2 of a series (check it picks up from episode 1's ending, same faces and voices)

**7. Send what's wrong**, with the Make page link or the plan's "Raw plan" (lab users), and it gets fixed on this branch.


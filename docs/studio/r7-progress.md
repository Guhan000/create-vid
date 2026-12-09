# Studio R7: progress log

Plan: `docs/studio/r7-plan.md` (approved with every default, L-D1–L-D17). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r7` (from `revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| L1 | done | 5f0319d | Migration `0007_r7_long.sql` (columns only): `studio_episodes.kind` (`episode` default, `chapter`, `cut`) and `studio_projects.outline` (JSON, `'{}'`), with schema and snapshot. `lib/studio/long-kind.ts` checks the kind. Library and Schedule (`listEpisodes`, `finishedEpisodes`) hide chapters and list the cut; `/studio` lists neither (the cut isn't edited, chapters open from their long video); the editor refuses a cut and redirects to its page; a series lists its episodes, not its cut (counts, cover, next episode's settings); a chapter can't be shared or watched on its own; the series remix seed skips the cut. Tests: `tests/engine/long.test.mjs` (new, in `test:studio-engine`), `tests/db/schema.test.mjs` (0007) |
| L2 | done | 2331a90 | `lib/engine/join.ts` (pure): chapters' stored timelines → one EDL (ids prefixed `c<n>-`, everything moved by the chapter's start, each chapter's end card and "Previously on" dropped, a 2 s chapter card at each chapter's start, one end card at the end, each chapter's music kept with a 1 s crossfade at each join, the chapters list), checked with `edlProblems`; a chapter not made stops it ("Chapter 3 isn't made yet"); YouTube chapters list and its rules. `lib/engine/cut.ts`: `joinSource`/`joinPreview` (the price) and `runCut` (join → saved on the cut → R4's export: one assembly hold, settled or refunded). Engine `POST /cuts/start` (Workflow `kind: "cut"`, polled like an export). `assemble.ts`: `lambdaRoute` (long function over 180 s, `framesPerLambda = max(240, ceil(frames / 150))`, refused with a message naming `REMOTION_LONG_FUNCTION_NAME`), `refuse()` checked before any hold. EDL: `chapters`, music `fadeIn`/`fadeOut` (`trackFade`, drawn by the composition). Tests in `tests/engine/long.test.mjs` |
| L3 | done | b8de976 | Season cut. `lib/studio/long.ts`: the sheet (finished episodes, each with its seconds once trimmed; every finished episode picked at first), `prepareSeasonCut` (only this series' finished episodes, up to 30 min with cards, not while one is being made; the cut row is number 0 in the series project, `script.cut` keeps the picks, cards and Wide), `cutState` (the video, the YouTube list, the run, settling a stuck run) and `cutPrice` (assembly rate). `app/(app)/make/long-actions.ts`: Pro lock (lab exempt), balance check, claim, start, put back on failure; Make the season cut, Put together again, state. Series page: **Make the season cut** sheet (episodes, Chapter cards, Shape: the series' or Wide for YouTube 16:9, price) and the cut's card (video, Download, Share, Schedule, YouTube chapters with Copy, Make it again). `LongParts.tsx` holds the parts L6 reuses. Tests in `tests/engine/long.test.mjs` |
| L4 | done | a33be36 | Planning a long video. Create box: **3–10 min** (locked below Pro with "Pro plan or higher") opens a minutes pill (3, 5 or 10); at that length Format offers Auto, Explainer, Narrated, Drama and Long film, Model offers Good and Better (Good first), a long explainer starts on Graphics & stock. `checkBrief`: Pro and above on the server (`longOk`), those formats, Best refused, minutes 3/5/10; presets stay short. `rowsForBrief`: a `longform` project (`style_lock.long`, story film on Auto = `visuals: "mixed"`) and its cut (number 0). `lib/engine/outline.ts`: the outline pass (story film or explainer shape, schema in the system message, code outline in mock at $0, a pasted script split in code), chapter counts and lengths (L-D3), the bible from the outline, each chapter's brief, context and rule. `lib/engine/film.ts` + `POST /films/outline`: writes the outline, the chapter rows (kept, planned again or removed after an edit), the bible and the music mood. `planAndSaveEpisode`: a chapter gets the bible, the outline and the chapter before's ending; look, cast and narrator locked to earlier chapters (and their pictures and voices reused when it's made). Clip types: `mixed` (stills and AI video). Make page: a long video shows its outline and plans each chapter in order. Tests in `tests/engine/long.test.mjs` |
| L5 | done | 5895bd2 | Make all. `lib/engine/film-run.ts` (`runFilm`, Workflow payload `kind: "film"`, `POST /films/start`, instance `ep-<cut>-<run>`): the chapters not made yet, each its own episode run (`ep-<chapter>-<run>`, its own holds), the first alone while none is made, then 2 at a time, D1 read between 60 s sleeps; a chapter that fails stops new starts and the others are kept; then the join (L2). Engine deps `startChapter` and `runState` (the Worker's Workflow binding). App: `makeAllCheck` (Good or Better, nothing being made, every chapter planned, the balance covers every chapter not made plus the join: "This needs N credits; you have M.") and `makeAllAction` (Pro lock, claim, start, put back on failure). Tests in `tests/engine/long.test.mjs` (order and batches, resume after a failure, refusals) |
| L6 | done | f316b08 | The long video's page (`/make/<cut>` for a `longform` project, `LongScreen.tsx`): kind and minutes, title and logline; one row per chapter (number, title, summary, length, clip-mix chips, credits, status, Open); **Edit outline** (rename the video and chapters, change a summary or a length, add or remove a chapter within 3-8, **Write the outline again**), then the changed chapters are planned again in order; **Make all** with the total and the balance ("Get credits" when short); live progress per chapter, then "Putting it together"; the result through `CutResult` (video, Download, Share, Schedule, YouTube chapters with Copy) and **Put together again**. A chapter's own Make page goes back to its long video and has no Share, Schedule or series buttons of its own |
| L7 | done | 886d7a8 | Tests and runbook. New test: Put together again after a chapter is made again (refused while the chapter is being made, the old video plays until the new join is ready, one assembly hold, the page then plays the new video). The plan's other L7 tests were written with their steps (migration, schema and snapshot in `tests/db/schema.test.mjs`; the rest in `tests/engine/long.test.mjs`). `docs/studio/r1a-runbook.md`: migrations 0006 and 0007 in the setup table, **Long videos (R7)** (the long function, `REMOTION_LONG_FUNCTION_NAME` on the engine deploy, the Studio site, the spend cap for a live long test, the Pro lock) and **§3.2c** checks. `npm run build` passed (compiled, 176 pages generated, exit 0) |

## Decisions made in the run

- **L1 /studio list:** it shows `episode` rows only. A chapter opens in the editor from its long video's page (Open, then Open in editor); the cut isn't edited (L-D14), so `editorView` returns nothing for it and the editor route sends it to `/make/<id>`. `saveTimeline` also refuses a cut's timeline.
- **L2 chapter cards:** a card starts every chapter, the first one too, so the YouTube list's 0:00 entry is "Chapter 1". With cards off the list still starts each chapter at its first clip.
- **L2 music in a joined video:** each chapter keeps its own track, from its card to its end, overlapping the next by 1 s (half a second each side of the join) with a 1 s fade out and fade in; the last one runs under the end card. `edlProblems` keeps its one-track rule (from 0 to the end) and, with more than one track, checks each stays inside the video and no more than two play at once. When only one chapter has music, that track runs the whole video.
- **L2 the cut's run:** the join and R4's export share one Workflow instance (`ep-<cut>-<run>`), so the Make page's poll works. A join that fails (a chapter not made, or a long cut with no long function) stops before any hold and puts the cut back to ready (with an earlier video) or planned.
- **L2 Lambda chunk timeout:** `timeoutInMilliseconds` is 120 s on the shared function and 840 s on the long one.
- **L1 sharing:** a chapter can't be shared (the cut is the long video's link); a chapter row marked shared by hand still 404s.
- **L3 where the season cut lives:** a `kind = 'cut'` row (number 0) in the series' own project, so a series has one season cut. Its page is the series page; `/make/<cut>` sends people there. Making it again (L-D17) updates the picks on the same row and the row points to the new file.
- **L3 the sheet's first picks:** every finished episode, in order. An episode not finished can't be picked.
- **L3 the cut's shape:** the series' aspect, or 16:9 with the blurred fit when Wide for YouTube is picked (stored on the cut row's aspect).
- **L3 the Pro lock:** checked in the server action (lab emails exempt), the same text as the Create box: "Long videos need the Pro plan or higher." The sheet shows the lock and keeps the button off below Pro.
- **L3 the price in the sheet:** the assembly rate (4 credits a second) on the picked episodes' seconds plus 2 s per card and the end card, worked out in the browser for the live number; the server works it out again before holding.
- **L4 the bible:** built in code from the outline (its cast, world and logline). The outline pass already asks the model for the cast's looks and the world, so there is no second model call.
- **L4 a pasted script:** it isn't sent to the model for an outline. Code splits it at blank lines into chapters of about the same length, in order, and each chapter is planned from its own part, word for word. Chapter titles come from each part's first line.
- **L4 chapter rows:** number 1…n (the cut is 0), with the cut's tier, look, captions and aspect. The Create box images go to chapter 1; later chapters carry its cast pictures.
- **L4 an outline edit:** a chapter whose summary, ending and length didn't change keeps its plan and clips. One that changed is planned again and its old clips aren't kept (a new plan can reuse the same clip ids). Extra chapters are removed. Lengths are always fitted to the video's 3, 5 or 10 minutes.
- **L4 the look, cast and narrator (L-D8):** when the look is Auto, chapters 2+ take chapter 1's planned look. Each chapter copies the earlier chapters' cast looks, voice descriptions and narrator voice style when it is planned, and reuses the pictures and voices an earlier chapter already made when it is made. Saved characters keep their library pictures.
- **L4 planning the chapters:** the page plans them one at a time, in order, so each one reads the chapter before (one planner call per request, inside the engine's request time). Its own rate limit: 24 chapters in 10 minutes, 200 a day; new outlines 6 in 10 minutes, 40 a day. Outline edits don't count.
- **L4 the planner prompt:** a chapter gets a "LONG VIDEO: this is chapter N of M" rule in place of the series paragraph, plus the outline, the bible and the chapter before.
- **L4 a story film on Auto:** stored as `style_lock.visuals = "mixed"`: stills for calm moments, AI video for action and spoken lines (L-D5). A long explainer on Auto already means stock and graphics; the Create box shows Graphics & stock.
- **L4 presets:** a preset with 3–10 min is refused ("Presets make videos up to 90 seconds"). A saved 3–10 min default below Pro opens at 90 s.
- **L4 an older test:** `tests/engine/make.test.mjs` "rows" used the old 3-minute length; it now uses 90 s with the same checks, since 3–10 min makes a long video (covered in `long.test.mjs`).
- **L5 one instance per run:** Make all runs on the cut's instance `ep-<cut>-<run>`, so the page polls it like a cut. Each chapter is its own episode run (`ep-<chapter>-<run>`, same run id) with its own holds, settled or refunded by that run.
- **L5 the first chapter alone:** while no chapter is made yet, the first one is made alone so the cast's pictures and voices exist before the others start (they reuse them, L4). Then 2 at a time (L-D9).
- **L5 waiting:** the Workflow sleeps 60 s between rounds, at most 300 rounds (5 hours); past that it stops and Make all again picks up where it stopped. A chapter someone is making from its own page is waited for, not started twice. A chapter run that ended without settling its chapter (it stopped early) is put back by reading that run's Workflow state.
- **L5 a failure:** no new chapters start, the ones running finish and are kept, the cut goes back to ready (with an earlier video) or planned. The message: "Chapter N wasn't made. Open it to see why, then Make all again." Make all again only makes what's missing.
- **L5 the balance check:** in the app before anything starts: every chapter not made (its next run's credits, as its own page shows them) plus the join at the assembly rate. Best is refused, and so is a video or chapter already being made. The cut shows as being made for the whole run.
- **L5 a flaky R4 test:** `tests/engine/share.test.mjs` failed about 1 run in 70 when a random id contained "777" (a number it checks never leaks). Its fixture now makes ids without "777" or "4321"; the assertions are unchanged.
- **L6 editing lengths:** a chapter's length is picked in 15 s steps from 45 s to 2 min 30 s. On save every length is fitted to the video's 3, 5 or 10 minutes, so the picks set the proportions. Write the outline again asks a second time ("Yes, plan every chapter again").
- **L6 which button shows:** **Make all** while there is no video yet, or a chapter changed since the video was made (that chapter is no longer made). **Put together again** sits with the result once every chapter is made (after editing a chapter's timeline or clips and making it again).
- **L6 progress:** the chapter rows refresh every 5 s while it is being made ("Making the chapters: N of M made", then "Putting it together"); the page can be left and opened again.
- **L6 a chapter's own page:** back to the long video; no Share, Schedule or Make it a series there, since the long video is what's shared and scheduled (L1).
- **L7 `REMOTION_LONG_FUNCTION_NAME`:** passed with `--var` on the engine deploy, like `REMOTION_SERVE_URL`; the wrangler config isn't edited by the run.
- **L7 the spend cap:** the runbook suggests `PROVIDER_MAX_USD_PER_DAY:60` for one live 3-minute story film on Good, and 20 again afterwards. Explainers and season cuts fit under 20.

## Things the owner must do

- Deploy the long Remotion function once (`npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1`) and set its name as `REMOTION_LONG_FUNCTION_NAME` on the engine.
- Redeploy the **Studio** Remotion site (`creatvid-studio-dev`): the composition now draws the music crossfades.
- Apply migration `0007_r7_long.sql` to dev D1 (after `0005` and `0006` if they aren't applied yet).

## Fixes after the run

Found in a review after L7 (owner: "continue if any fixes needed"):

- **The long video's page:** a stray "0" showed under the header while a new video had no chapters yet. A chapter made again after the video was put together now marks the video out of date ("Put together again to use it"; `cutOutOfDate`, each chapter's `madeAt`). When writing the outline or planning a chapter failed, there was no way to try again without reloading: **Write the outline** and **Plan the chapters** now show after a failure.
- **Make one like this from a long video:** it now carries the minutes (from `style_lock.long`, else the nearest of 3, 5 and 10), a long format, Good or Better, and no preset. Below Pro it opens at 90 s, like a saved 3–10 min default. A shared season cut is remixed as an episode of its series (the first episode's settings, never the idea); before, it filled an episode at 3–10 min, which the Create box refuses.
- **Checks:** tsc, eslint, `test:studio-engine`, `test:studio-providers`, `test:studio-db` and `npm run build` passed after these fixes.
- **A new character in two chapters at once:** Make all no longer starts a chapter that brings in a character no made chapter has yet while another chapter with that character is being made. It starts the next chapter instead, and the waiting one goes once the character has its picture and voice. Saved characters keep their library pictures and never wait.

## Known gaps

- None found beyond the owner checks above.

## Verification checklist (owner)

Everything below is for **dev** only. Nothing here touches `main`, Supabase, Classic's Remotion site (`creat-vid`) or Classic's render function.

### 1. Get the branch

After you merge `studio-r7` into `revamp-v1`:

```bash
git checkout revamp-v1
```

```bash
git pull origin revamp-v1
```

```bash
npm install
```

Optional local checks (all mock, $0):

```bash
npx tsc --noEmit -p .
```

```bash
npm run test:studio-engine
```

```bash
npm run test:studio-providers
```

```bash
npm run test:studio-db
```

### 2. Migrations 0005, 0006, 0007 on dev D1

See which are still missing, apply them, then check the two new columns:

```bash
npx wrangler d1 migrations list creatvid-dev --remote --config wrangler.studio-dev.jsonc
```

```bash
npx wrangler d1 migrations apply creatvid-dev --remote --config wrangler.studio-dev.jsonc
```

```bash
npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc --command "SELECT name FROM pragma_table_info('studio_episodes') WHERE name = 'kind' UNION ALL SELECT name FROM pragma_table_info('studio_projects') WHERE name = 'outline'"
```

The last one prints `kind` and `outline`. (`npm run studio:db:migrate:dev` is the same `apply` command.)

### 3. The long render function (once)

```bash
npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1
```

```bash
npx remotion lambda functions ls --region=us-east-1
```

Copy the new function's name (it ends in `-disk10240mb-900sec`). Classic's function and the shared 240 s function are untouched.

### 4. The Studio Remotion site (`creatvid-studio-dev` only)

```bash
npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
```

```bash
npx remotion lambda sites ls --region us-east-1
```

Never `--site-name creat-vid`, and never `npm run remotion:lambda:deploy-site`.

### 5. Redeploy the engine with `REMOTION_LONG_FUNCTION_NAME`

All mock first (the config's defaults; $0):

```bash
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc --var REMOTION_LONG_FUNCTION_NAME:<long function name>
```

Live, when budget allows (a live long story film needs a higher cap for that day; put it back to 20 afterwards):

```bash
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc --var PROVIDER_MODE:live --var PLANNER_MODE:live --var ASSEMBLY_MODE:lambda --var REMOTION_SERVE_URL:<creatvid-studio-dev serve url> --var REMOTION_LONG_FUNCTION_NAME:<long function name> --var PROVIDER_MAX_USD_PER_DAY:60
```

Restart `next dev` after `npm install` so the app has the new code.

### 6. Mock checks ($0, signed in with a Pro or lab account)

| # | Do | Expect |
|---|---|---|
| 1 | Home · Explainer · **3–10 min** · 3 minutes · Good · Generate | `/make/<id>` writes an outline: 3 chapters, 45-150 s each, adding up to 3 minutes; each chapter is planned in turn |
| 2 | **Edit outline**, change one chapter's summary, **Save outline** | Only that chapter is planned again |
| 3 | **Make all** | Total and balance shown first; chapter 1 is made alone, then 2 at a time; "Making the chapters: N of M made", then "Putting it together"; one video at the end |
| 4 | The finished video | YouTube chapters list starts at 0:00 with 3 entries; Copy works; one end card |
| 5 | Home · Long film · 3 minutes · Good · Generate, then Make all | Same flow; every chapter has the same cast and narrator voice |
| 6 | Open a chapter, change its timeline, **Update video**, then **Back to the long video**, **Put together again** | The new join replaces the video; the old one plays until then |
| 7 | A series with 2+ ready episodes → **Make the season cut** | Cards say "Episode N"; price at the assembly rate; one video |
| 8 | Share the cut, open the link signed out | `/v/<slug>` plays the whole video; a chapter has no Share |
| 9 | Library and Schedule | The cut shows as the project's video; chapters aren't listed |
| 10 | A Creator (below Pro) account | 3–10 min is locked with "Pro plan or higher"; the server refuses it too |

### 7. Live checks (when budget allows)

| # | What | Roughly |
|---|---|---|
| 1 | A 3-minute explainer on Good (stills, stock and graphics) | Cheap; fits the 20 cap |
| 2 | A season cut of a finished series | Assembly only (4 credits a second) |
| 3 | One 3-minute story film on Good | The most expensive; raise the cap for that day (step 5) |

Over 3 minutes the cut renders on the long function; if it is missing, the cut is refused before any credits are held with a message naming `REMOTION_LONG_FUNCTION_NAME`.

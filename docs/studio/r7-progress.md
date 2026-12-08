In progress: L5 since 2026-12-08 19:03 UTC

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

## Things the owner must do

- Deploy the long Remotion function once (`npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1`) and set its name as `REMOTION_LONG_FUNCTION_NAME` on the engine.
- Redeploy the **Studio** Remotion site (`creatvid-studio-dev`): the composition now draws the music crossfades.
- Apply migration `0007_r7_long.sql` to dev D1 (after `0005` and `0006` if they aren't applied yet).

## Known gaps

- A character who first appears in two chapters made at the same time can get two different pictures. The first chapter is made alone first, which covers the main cast.
- "Make one like this" from a long video opens the Create box at 3–10 min with 3 minutes (the minutes aren't carried).

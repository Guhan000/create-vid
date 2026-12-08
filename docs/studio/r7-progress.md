In progress: L2 since 2026-12-08 18:32 UTC

# Studio R7: progress log

Plan: `docs/studio/r7-plan.md` (approved with every default, L-D1–L-D17). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r7` (from `revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| L1 | done | 5f0319d | Migration `0007_r7_long.sql` (columns only): `studio_episodes.kind` (`episode` default, `chapter`, `cut`) and `studio_projects.outline` (JSON, `'{}'`), with schema and snapshot. `lib/studio/long-kind.ts` checks the kind. Library and Schedule (`listEpisodes`, `finishedEpisodes`) hide chapters and list the cut; `/studio` lists neither (the cut isn't edited, chapters open from their long video); the editor refuses a cut and redirects to its page; a series lists its episodes, not its cut (counts, cover, next episode's settings); a chapter can't be shared or watched on its own; the series remix seed skips the cut. Tests: `tests/engine/long.test.mjs` (new, in `test:studio-engine`), `tests/db/schema.test.mjs` (0007) |
| L2 | done | (see L3 row) | `lib/engine/join.ts` (pure): chapters' stored timelines → one EDL (ids prefixed `c<n>-`, everything moved by the chapter's start, each chapter's end card and "Previously on" dropped, a 2 s chapter card at each chapter's start, one end card at the end, each chapter's music kept with a 1 s crossfade at each join, the chapters list), checked with `edlProblems`; a chapter not made stops it ("Chapter 3 isn't made yet"); YouTube chapters list and its rules. `lib/engine/cut.ts`: `joinSource`/`joinPreview` (the price) and `runCut` (join → saved on the cut → R4's export: one assembly hold, settled or refunded). Engine `POST /cuts/start` (Workflow `kind: "cut"`, polled like an export). `assemble.ts`: `lambdaRoute` (long function over 180 s, `framesPerLambda = max(240, ceil(frames / 150))`, refused with a message naming `REMOTION_LONG_FUNCTION_NAME`), `refuse()` checked before any hold. EDL: `chapters`, music `fadeIn`/`fadeOut` (`trackFade`, drawn by the composition). Tests in `tests/engine/long.test.mjs` |

## Decisions made in the run

- **L1 /studio list:** it shows `episode` rows only. A chapter opens in the editor from its long video's page (Open, then Open in editor); the cut isn't edited (L-D14), so `editorView` returns nothing for it and the editor route sends it to `/make/<id>`. `saveTimeline` also refuses a cut's timeline.
- **L2 chapter cards:** a card starts every chapter, the first one too, so the YouTube list's 0:00 entry is "Chapter 1". With cards off the list still starts each chapter at its first clip.
- **L2 music in a joined video:** each chapter keeps its own track, from its card to its end, overlapping the next by 1 s (half a second each side of the join) with a 1 s fade out and fade in; the last one runs under the end card. `edlProblems` keeps its one-track rule (from 0 to the end) and, with more than one track, checks each stays inside the video and no more than two play at once. When only one chapter has music, that track runs the whole video.
- **L2 the cut's run:** the join and R4's export share one Workflow instance (`ep-<cut>-<run>`), so the Make page's poll works. A join that fails (a chapter not made, or a long cut with no long function) stops before any hold and puts the cut back to ready (with an earlier video) or planned.
- **L2 Lambda chunk timeout:** `timeoutInMilliseconds` is 120 s on the shared function and 840 s on the long one.
- **L1 sharing:** a chapter can't be shared (the cut is the long video's link); a chapter row marked shared by hand still 404s.

## Things the owner must do

- Deploy the long Remotion function once (`npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1`) and set its name as `REMOTION_LONG_FUNCTION_NAME` on the engine.
- Redeploy the **Studio** Remotion site (`creatvid-studio-dev`): the composition now draws the music crossfades.
- Apply migration `0007_r7_long.sql` to dev D1 (after `0005` and `0006` if they aren't applied yet).

## Known gaps

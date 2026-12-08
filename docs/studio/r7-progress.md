In progress: L1 since 2026-12-08 18:22 UTC

# Studio R7: progress log

Plan: `docs/studio/r7-plan.md` (approved with every default, L-D1–L-D17). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r7` (from `revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| L1 | done | (see L2 row) | Migration `0007_r7_long.sql` (columns only): `studio_episodes.kind` (`episode` default, `chapter`, `cut`) and `studio_projects.outline` (JSON, `'{}'`), with schema and snapshot. `lib/studio/long-kind.ts` checks the kind. Library and Schedule (`listEpisodes`, `finishedEpisodes`) hide chapters and list the cut; `/studio` lists neither (the cut isn't edited, chapters open from their long video); the editor refuses a cut and redirects to its page; a series lists its episodes, not its cut (counts, cover, next episode's settings); a chapter can't be shared or watched on its own; the series remix seed skips the cut. Tests: `tests/engine/long.test.mjs` (new, in `test:studio-engine`), `tests/db/schema.test.mjs` (0007) |

## Decisions made in the run

- **L1 /studio list:** it shows `episode` rows only. A chapter opens in the editor from its long video's page (Open, then Open in editor); the cut isn't edited (L-D14), so `editorView` returns nothing for it and the editor route sends it to `/make/<id>`. `saveTimeline` also refuses a cut's timeline.
- **L1 sharing:** a chapter can't be shared (the cut is the long video's link); a chapter row marked shared by hand still 404s.

## Things the owner must do

- Apply migration `0007_r7_long.sql` to dev D1 (after `0005` and `0006` if they aren't applied yet).

## Known gaps

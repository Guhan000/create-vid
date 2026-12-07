# Studio R4: progress log

Plan: `docs/studio/r4-plan.md` (approved with every default, E-D1–E-D15, W-D1–W-D4). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r4` (from `studio-r2-r3`, then `git merge --no-edit origin/revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| E1 | done | (this commit) | Migration `0006_r4_editor_share.sql` (columns and two unique indexes, no rebuild) with schema and snapshot: `studio_timeline.edited`, `studio_episodes.share_slug/shared/share_idea`, `studio_projects.share_slug/shared`. `lib/studio/timeline-edit.ts`: pure edits (reorder, trim, split, duplicate, delete, add clip/graphic/still/stock/upload/AI placeholder, overlays with 2 lanes, caption words, captions style/position/size/hide per clip, volumes, music, end card, shape and fit, re-voice a line, swap a remade clip, snap) that keep the EDL valid (`edlProblems`). `lib/studio/edl-parse.ts`: `parseEdl` rebuilds every saved EDL and refuses media that isn't the user's own. EDL gains optional R4 fields; `buildEdl` fills them; older timelines are filled by `normalizeEdl` |

## Decisions made in the run

- **E1 EDL fields:** the EDL stays `version: 1`; every R4 field is optional, so R1–R3 timelines still render unchanged. New: a clip's `beatId` and `type`; each overlay's, sound's and caption word's `clipId` (the clip it follows when Linked is on) and an overlay's `lane`; a narration's `text`, `duration` and `voiceId`; a word's `line` (the narration it was spoken in); `speech` (the speech windows with their clip, so `duck` can be rebuilt after edits); `fit`, `source.aspect`, `fadeOut`, `endText`, caption `position`/`size`/`hidden`, `music.remake`, a sound's `trimStart`.
- **E1 older timelines:** `normalizeEdl` gives an R1–R3 timeline its owners by id (`b1-o0`, `b1-narration`) or by time, its narration text from the plan and its length from the speech window. It runs every time the editor loads a timeline and is idempotent.
- **E1 the main track** is the clips and the graphics (title and template cards) in time order; the end card is not on it and always comes last. A video clip's own length is `sourceSeconds`; lengthening it past that holds its last frame (the existing `hold`), so stills, looping stock and graphics just get longer.
- **E1 Linked:** a clip's overlays, narration, converted voice, words and speech windows move with it. Trimming a clip's start also moves what is said in the clip itself (its dialogue words and converted voice) with the picture and drops the cut part; narration stays anchored to the clip's start. With Linked off they stay where they are; on delete they lose their owner and stay.
- **E1 duplicate** copies the clip with its overlays and what is said in it, but not its narration (it would be heard twice).
- **E1 limits:** a clip is 0.5 to 60 s, a video up to 200 clips and an hour, a caption word up to 40 characters, a text overlay up to 300.
- **E1 parseEdl media rule:** a src must be `<media host>/studio/<user id>/…` (no `..`, no encoded dots), a `static:<file>` preview fixture, or under a configured fixture host (the mock's). Stock clips are allowed once copied under the user's prefix.
- **E1 share slugs:** unique indexes on `share_slug` in both tables (NULL until first shared, and SQLite allows many NULLs), so two shares can never collide.

## Owner to do

- Apply migration `0006_r4_editor_share.sql` to dev D1 (after `0005` if not done yet). Commands at the end.

## Known gaps

- (none yet)

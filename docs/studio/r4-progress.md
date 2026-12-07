# Studio R4: progress log

Plan: `docs/studio/r4-plan.md` (approved with every default, E-D1–E-D15, W-D1–W-D4). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r4` (from `studio-r2-r3`, then `git merge --no-edit origin/revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| E1 | done | cee9195 | Migration `0006_r4_editor_share.sql` (columns and two unique indexes, no rebuild) with schema and snapshot: `studio_timeline.edited`, `studio_episodes.share_slug/shared/share_idea`, `studio_projects.share_slug/shared`. `lib/studio/timeline-edit.ts`: pure edits (reorder, trim, split, duplicate, delete, add clip/graphic/still/stock/upload/AI placeholder, overlays with 2 lanes, caption words, captions style/position/size/hide per clip, volumes, music, end card, shape and fit, re-voice a line, swap a remade clip, snap) that keep the EDL valid (`edlProblems`). `lib/studio/edl-parse.ts`: `parseEdl` rebuilds every saved EDL and refuses media that isn't the user's own. EDL gains optional R4 fields; `buildEdl` fills them; older timelines are filled by `normalizeEdl` |
| E2 | done | e67d6dd | Engine: `POST /timeline/export` (Workflow payload `kind: "export"`, polled like a render: one assembly hold for the main track's seconds, settled or refunded; a new music mood is made inside it), `POST /lines/revoice` (TTS per line with word times, its own hold, all or nothing), `POST /stock/search` (free; mock returns the fixture) and `POST /stock/copy`; `/episodes/start` takes `keepEdits`; the EDL step keeps an edited timeline and swaps remade clips into their slots (`swapRemade`, E-D3). App: `lib/studio/editor.ts` (editor view, versioned save through `parseEdl`, versions, recent editable videos, prices), `app/(app)/studio/actions.ts` (save, reload, pick a version, export, re-voice, stock search and pick, add an AI clip or still, Make again, remake a clip with a new line, voices); Make page's `renderAction` takes `keepEdits`; `makeView.timelineEdited`. Tests: `tests/engine/editor.test.mjs` |
| E3 | done | (this commit) | `/studio/[id]`: top bar (back, editable title, shape menu, saved state, undo and redo), left rail (Scenes, Text, Captions, Voice, Audio), panel area and a `@remotion/player` preview of `StudioEpisode` (browser only), with one shared playhead (`playhead.ts`, outside React state). `useTimeline`: every change goes through an E1 function, autosave about 1 s later with the version, "Changed elsewhere, reload" on a conflict, undo history of 100 steps (`lib/studio/editor-history.ts`). Scenes list (click jumps the preview). Crop or blurred fit choice under the preview after a shape change, with the warning past a third. `/studio` lists recent videos to edit. Entries: **Open in editor** on the Make page result and on Library videos, **Edit** on series episodes. `lib/studio/frames.ts`: frame thumbnails from Media Transformations. `@remotion/player` 4.0.448 added |

## Decisions made in the run

- **E1 EDL fields:** the EDL stays `version: 1`; every R4 field is optional, so R1–R3 timelines still render unchanged. New: a clip's `beatId` and `type`; each overlay's, sound's and caption word's `clipId` (the clip it follows when Linked is on) and an overlay's `lane`; a narration's `text`, `duration` and `voiceId`; a word's `line` (the narration it was spoken in); `speech` (the speech windows with their clip, so `duck` can be rebuilt after edits); `fit`, `source.aspect`, `fadeOut`, `endText`, caption `position`/`size`/`hidden`, `music.remake`, a sound's `trimStart`.
- **E1 older timelines:** `normalizeEdl` gives an R1–R3 timeline its owners by id (`b1-o0`, `b1-narration`) or by time, its narration text from the plan and its length from the speech window. It runs every time the editor loads a timeline and is idempotent.
- **E1 the main track** is the clips and the graphics (title and template cards) in time order; the end card is not on it and always comes last. A video clip's own length is `sourceSeconds`; lengthening it past that holds its last frame (the existing `hold`), so stills, looping stock and graphics just get longer.
- **E1 Linked:** a clip's overlays, narration, converted voice, words and speech windows move with it. Trimming a clip's start also moves what is said in the clip itself (its dialogue words and converted voice) with the picture and drops the cut part; narration stays anchored to the clip's start. With Linked off they stay where they are; on delete they lose their owner and stay.
- **E1 duplicate** copies the clip with its overlays and what is said in it, but not its narration (it would be heard twice).
- **E1 limits:** a clip is 0.5 to 60 s, a video up to 200 clips and an hour, a caption word up to 40 characters, a text overlay up to 300.
- **E1 parseEdl media rule:** a src must be `<media host>/studio/<user id>/…` (no `..`, no encoded dots), a `static:<file>` preview fixture, or under a configured fixture host (the mock's). Stock clips are allowed once copied under the user's prefix.
- **E1 share slugs:** unique indexes on `share_slug` in both tables (NULL until first shared, and SQLite allows many NULLs), so two shares can never collide.

- **E2 stock copy endpoint:** the plan lists `/stock/search` only; picking a clip needs it copied into the user's R2 prefix (parseEdl allows nothing else), so the engine also has `POST /stock/copy`. It copies only from the stock sites' file hosts (`videos.pexels.com`, `player.vimeo.com`, `cdn.pixabay.com`) or the fixture host, over https, to `studio/<user>/stock/<provider>-<id>.mp4`.
- **E2 export:** the run id starts with `x` and the Workflow instance is `ep-<episode>-<run>`, so the Make page's status poll and run history work unchanged. Export claims the episode (`rendering`) like Render does. It holds `assemblyCredits` for the main track (the end card is free, as in a render). A failed export refunds the hold and sets the episode back to `ready` when an earlier video exists (`failed` otherwise), so the last good video stays.
- **E2 re-voice price:** `revoiceCredits(text)` = the ElevenLabs TTS rate (`AUDIO_USD.speechPer1kChars`) through the credit formula, at least 1 credit a line. All lines of one request are held together and refunded together if any fails. The new words also go into the plan's narration (and a new narrator voice into `plan.narration.voiceId`), so later runs speak them.
- **E2 new AI clips and stills** become plan beats at the end of the plan (shots are stored by plan position; a beat in the middle would mark every later clip to be made again). Their place in the video is the timeline's: a placeholder clip with the beat's id that the next run fills (the same swap as E-D3). "Start over from the plan" puts them at the end.
- **E2 Make again:** an AI clip is marked to make again; a still's picture is dropped from the plan so the next run makes it. Either way it is a render that keeps the edits, so it also makes any planned clip not made yet; the price shown is what that run holds (`pendingCredits`).
- **E2 a character's line:** **Remake clip with this line** saves the new words in the plan (`applyPlanEdits`) and renders that clip again, keeping the edits.
- **E3 the preview** loads only in the browser (`next/dynamic`, no server render): the composition loads its fonts when it is imported.
- **E3 the title** is saved when the field loses focus (or on Enter), so typing doesn't fill the undo history; it also updates the episode's title.
- **E3 the shape menu** names the shapes Tall, Wide, Square and Portrait with the ratio beside them, like the Create box.

## Owner to do

- Apply migration `0006_r4_editor_share.sql` to dev D1 (after `0005` if not done yet). Commands at the end.
- Redeploy the Studio engine (new endpoints `/timeline/export`, `/lines/revoice`, `/stock/search`, `/stock/copy`; the Workflow runs exports). No new settings or bindings.

## Known gaps

- (none yet)

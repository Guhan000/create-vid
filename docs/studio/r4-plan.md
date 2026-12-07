# Studio R4: the editor and the watch page (for one approval, then one cloud run)

**Status:** draft for owner approval (2026-12-07).
**Builds on:** `studio-r2-r3` (R2a templates, stills and stock; R2b presets; R3 characters and series). That branch isn't tested yet, so R4 is built on top of it, on its own branch `studio-r4`.
**Runs:** unattended in the cloud under `docs/studio/cloud-run-rules.md`. Progress goes in `docs/studio/r4-progress.md`. Every choice has a default below. The run uses it and writes down anything else it decides.

| Part | What you get | Steps |
|---|---|---|
| **Editor** | `/studio/[id]`: a timeline editor for any finished video (clip cards on the left, live preview on the right, tracks below), and Export | E1–E9 |
| **Watch page** | Public links for a video or a series, with a "Make one like this" button | W1–W3 |

**Layout reference:** the competitor editor the owner shared (2026-12-07):
- a left rail of panels
- clip cards with their line and length
- a preview
- tracks below: overlays, main, captions, voice, music

We build the same kind of editor in **our own v5 design**:
- graphite and gold
- Phosphor fill icons
- hairlines
- our own words

We never copy its branding, text or styling.

---

## 0. Decisions, with the default the run will use

| # | Question | Default |
|---|---|---|
| E-D1 | Build or buy (Remotion "Editor Starter") | **Build our own** on `@remotion/player` (pinned to `4.0.448`, the version the repo already uses). It's the same `StudioEpisode` composition Lambda renders, so the preview matches the export frame for frame. |
| E-D2 | What the editor edits | The **timeline** (the EDL in `studio_timeline`). The first edit marks it `edited`. From then on, Export puts together the edited timeline, not a fresh one from the plan. |
| E-D3 | Remaking a clip after timeline edits | The new clip **takes the old one's place** on the timeline, keeping its position and length. It's trimmed or held if the new one is a different length. On the Make page, a full **Render** asks: "Keep my timeline edits" (default) or "Start over from the plan". |
| E-D4 | Tracks | **Text & graphics** (overlays, 2 lanes) · **Main** (clips) · **Captions** · **Voice** (narration and lines) · **Music**. There is no second video track (no picture-in-picture, no compositing). |
| E-D5 | What you can do on the timeline | Select, multi-select (Shift), drag to reorder clips, trim clip ends, split at the playhead, duplicate, delete (the gap closes), move and stretch overlays and captions, clip volume, zoom, snap, undo and redo. **Keyboard:** Space play, S split, ←/→ one frame, Shift+←/→ ten frames, Delete, Ctrl/⌘+Z and Shift+Ctrl/⌘+Z. |
| E-D6 | "Linked" | **On by default**. Moving or trimming a clip moves its own lines and captions with it. A switch in the toolbar turns it off. |
| E-D7 | Editing a line | **Narration:** edit the text, then **Re-voice** (ElevenLabs TTS for that line only, with captions remade from it). This costs the voice credits for that line. **A line a character speaks in an AI clip:** editing it offers **Remake clip with this line** (clip credits). A new voice under an old mouth would break lip-sync. |
| E-D8 | Adding things | Between any two clips: **Graphic** (the R2a templates), **Animated still** (image credits), **Stock clip** (search, free), **Upload** (your own image or video, up to 60 s and 200 MB), **AI clip** (clip credits). Overlays: text, lower third, chat screen, counter, title. |
| E-D9 | Clip thumbnails on the track | A filmstrip of frames from Cloudflare Media Transformations (already enabled), cached. Waveforms come from `@remotion/media-utils`, which the repo already has. |
| E-D10 | Export | Puts together the edited timeline on Lambda. It costs **only the assembly credits per second**, the same rate as today's "Put together again". It shows progress, then Download and Schedule. |
| E-D11 | Changing the shape (9:16 ↔ 16:9 ↔ 1:1 ↔ 4:5) | Allowed in the editor. Clips are **cropped to fill** by default, or **Fit with a blurred background** (a switch). There's a warning when cropping cuts more than a third of the picture. |
| E-D12 | Saving | Autosave about 1 s after each change, with the timeline's version number. If the same video is open in two tabs, the older one says "Changed elsewhere, reload". Undo history lasts for the session, at most 100 steps. |
| E-D13 | Phones | Below 1024 px wide, the editor shows the preview, plus Captions, Music and Export. The timeline needs a bigger screen and says so. Tablets in landscape get the full editor. |
| E-D14 | AI helper in the editor | Not in R4. The Director agent is R5, but the rail leaves room for it. |
| E-D15 | Watermark | None. Every plan is paid, so there's no free-tier watermark. |
| W-D1 | Public links | **`/v/<slug>`** for a video and **`/s/<slug>`** for a series. The slug is random (10 characters) and unguessable. Nothing is public until the owner of the video turns on **Share**. Turning it off makes the link 404. |
| W-D2 | Search engines | The pages are **noindex** for now. Links still preview well, with an OG image from a frame plus the title. You can open them to search engines later with one switch in code. |
| W-D3 | "Make one like this" | It opens the Create box with the **same preset and settings**, but not the prompt. The prompt is copied only if the creator ticked **Share my idea**, which is off by default. A visitor who isn't signed in goes through sign-up first. |
| W-D4 | What the page shows | The video, the title, "Made with CreatVid", **Make one like this**, and **Watch the series** (all episodes in order) when it's part of a series. It shows no creator name or email, and no comments or likes. |

---

## Editor

### E1. Data and the edit rules
- **Migration `0006_r4_editor_share.sql`** (columns only, no table rebuild), plus `lib/db/schema/studio.ts` and the drizzle snapshot:
  - `studio_timeline.edited` (0/1)
  - `studio_episodes`: `share_slug`, `shared` (0/1), `share_idea` (0/1)
  - `studio_projects`: `share_slug`, `shared` (0/1), for a series
- **`lib/studio/timeline-edit.ts`**: pure edit functions on an EDL:
  - reorder, trim, split, duplicate, delete
  - add a clip, card, overlay or audio
  - move or stretch an overlay or caption
  - edit a caption word
  - set a volume
  - change the shape and fit

  Each one keeps the EDL valid:
  - no gaps on the main track
  - the video length recomputed
  - captions and lines follow their clip when linked
  - the end card stays last
- **`parseEdl`** (server side) checks every saved EDL. Every media `src` must be the media host under the user's own `studio/<user>/…` prefix, a fixture, or a stock clip already copied to R2. Anything else is refused.

### E2. Server side
- **Load:** the episode, its timeline, the shot versions per clip, and the voices.
- **Save:** an EDL with its base version (refused if it's old) through `parseEdl`, then set `edited = 1`.
- **New engine endpoints**, with the same token as the others:
  - **`POST /timeline/export`:** assembly only, from the stored EDL. One assembly credit hold, settled or refunded, the same as now.
  - **`POST /lines/revoice`:** TTS for one narration line, plus captions for it. Its own small hold.
  - **`POST /stock/search`:** returns matches. Free; mock returns the fixture.
- **Remaking a clip or picking another version** swaps the clip into its place on an edited timeline (E-D3). This also applies to the engine's EDL step after a full render.

### E3. Editor shell and preview
- `/studio/[id]` (an episode id) with:
  - **Top bar:** back, title (editable), shape menu, undo/redo, the saved state, **Export**.
  - **Left rail:** Scenes, Text, Captions, Voice, Audio.
  - **Panel area,** then the **preview** on the right (`@remotion/player` with `StudioEpisode`).
- The playhead is shared by the preview, the timeline and the panels. Clicking a clip card jumps the preview to it.
- `/studio` (no id) lists your recent videos to edit. This replaces the empty state.
- **Entries:**
  - **Open in editor** on the Make page and on each Library video
  - **Edit** on each series episode

### E4. Timeline
- Tracks from E-D4, with a time ruler, zoom (fit, then in and out), scrolling, a playhead with scrubbing, snapping to clip edges and the playhead, and the selection count.
- All the actions from E-D5, through the E1 functions only. The UI never edits the EDL itself.
- Filmstrip thumbnails (E-D9), waveforms on voice and music, and caption words as chips.
- The toolbar has: go to start, play, go to end, time, undo, redo, split, duplicate, delete, the Linked switch (E-D6), zoom, and a short shortcut hint.

### E5. Scenes panel (clip cards)
- One card per main-track clip, showing:
  - number
  - type chip (AI video / Still / Stock / Graphic / Upload)
  - its line or narration
  - length
  - thumbnail
- **Card actions:**
  - **Versions:** pick another take, free.
  - **Make again:** clip or picture credits, with the price shown first.
  - **Change to…:** reuses R2a.
  - **Duplicate**, **Delete**.
- **+** between cards opens the add menu (E-D8).
- **Upload** reuses the Studio upload (own uploads only) and makes an Upload clip. A video's own length is used, trimmed to the gap if needed.

### E6. Text and graphics panel
- Add or edit overlays: text, lower third, chat screen, counter, title. They have the timing and theme from the video's graphics theme.
- Edit a graphic clip's words, the same rules as the R2a Make page.
- End card text: on or off.

### E7. Captions, Voice and Audio panels
- **Captions:**
  - the style (the same 5 as the Create box)
  - position (bottom, middle, top)
  - size (S, M, L)
  - edit any word (a typo fix keeps its timing)
  - hide captions for one clip
- **Voice:**
  - each narration line with **Re-voice** (E-D7)
  - the narrator voice, with previews (changing it re-voices every line, with the price shown first)
  - each character line: its text, and **Remake clip with this line**
- **Audio:**
  - music mood (re-made by the engine, or keep the current track)
  - music volume
  - how much the music dips under voices
  - each clip's own sound (volume and mute)
  - fade out at the end

### E8. Export
- **Export** saves, then calls `/timeline/export`, then shows progress (the same status polling as the Make page). When it's done: Download, Schedule (the existing composer, with the video filled in) and Copy share link (W2).
- Shape change: crop or blurred fit (E-D11), drawn by the composition. The `StudioEpisode` change is small and covered by tests, plus a preview composition. The Studio Remotion site needs a redeploy (in the runbook).

### E9. Small screens, the empty and error states, tests
- The phone layout from E-D13.
- **Empty and error states:** a video not ready yet, a timeline older than R4 (built on the fly from the plan), a save conflict, export failed (credits back).
- **Tests:**
  - every `timeline-edit` function keeps the EDL valid
  - `parseEdl` refuses foreign media
  - save with a stale version
  - export holds and settles
  - re-voice changes only that line and its captions
  - a remade clip swaps into an edited timeline
  - shape change crop and fit
  - migration, schema and snapshot match

---

## Watch page

### W1. Public pages
- `app/v/[slug]` (a video) and `app/s/[slug]` (a series). They sit outside the signed-in app, so the middleware lets them through. They read only shared rows, by slug.
- The page content follows W-D4. It is v5 style, mobile-first, and fast: a static shell, with the video from the media host.
- Metadata includes the OG image (a frame), title and `noindex` (W-D2).

### W2. Share controls
- **Share** in the editor top bar, on Make page results, on Library videos and on the series page:
  - a switch (shared or not)
  - **Copy link**
  - **Share my idea** (W-D3)
- Series sharing shares the series page and its ready episodes.

### W3. "Make one like this" and tests
- The button goes to `/home?from=<slug>`, behind sign-up when needed. The Create box fills in the shared video's preset and settings, and the idea if it was shared.
- **Tests:**
  - unshared slugs 404
  - turning sharing off hides the page
  - no private fields in the page data (email, prompt unless shared, credits)
  - the remix prefill
  - the middleware lets the public paths through and nothing else

---

## What you verify after the run

1. Check out `studio-r4`. It includes everything from `studio-r2-r3`, so one test pass covers R2a–R4.
2. Apply migrations `0005` (if not done yet) and `0006` to dev D1.
3. Redeploy the engine and the **Studio** Remotion site (the runbook has the exact commands).
4. **Mock run:**
   - open a finished video in the editor
   - reorder, trim, split, add a graphic, edit a caption word
   - re-voice a narration line
   - change 9:16 → 16:9 with a blurred fit
   - Export
   - share it, and open `/v/<slug>` in a private window
   - press **Make one like this**
5. **Live:** export one edited video, and re-voice one line.

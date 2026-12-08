# Studio R4: progress log

Plan: `docs/studio/r4-plan.md` (approved with every default, E-D1–E-D15, W-D1–W-D4). Rules: `docs/studio/cloud-run-rules.md`.
Branch: `studio-r4` (from `studio-r2-r3`, then `git merge --no-edit origin/revamp-v1`). Nothing is merged or deployed by the run.

## Steps

| Step | State | Commit | What changed |
|---|---|---|---|
| E1 | done | cee9195 | Migration `0006_r4_editor_share.sql` (columns and two unique indexes, no rebuild) with schema and snapshot: `studio_timeline.edited`, `studio_episodes.share_slug/shared/share_idea`, `studio_projects.share_slug/shared`. `lib/studio/timeline-edit.ts`: pure edits (reorder, trim, split, duplicate, delete, add clip/graphic/still/stock/upload/AI placeholder, overlays with 2 lanes, caption words, captions style/position/size/hide per clip, volumes, music, end card, shape and fit, re-voice a line, swap a remade clip, snap) that keep the EDL valid (`edlProblems`). `lib/studio/edl-parse.ts`: `parseEdl` rebuilds every saved EDL and refuses media that isn't the user's own. EDL gains optional R4 fields; `buildEdl` fills them; older timelines are filled by `normalizeEdl` |
| E2 | done | e67d6dd | Engine: `POST /timeline/export` (Workflow payload `kind: "export"`, polled like a render: one assembly hold for the main track's seconds, settled or refunded; a new music mood is made inside it), `POST /lines/revoice` (TTS per line with word times, its own hold, all or nothing), `POST /stock/search` (free; mock returns the fixture) and `POST /stock/copy`; `/episodes/start` takes `keepEdits`; the EDL step keeps an edited timeline and swaps remade clips into their slots (`swapRemade`, E-D3). App: `lib/studio/editor.ts` (editor view, versioned save through `parseEdl`, versions, recent editable videos, prices), `app/(app)/studio/actions.ts` (save, reload, pick a version, export, re-voice, stock search and pick, add an AI clip or still, Make again, remake a clip with a new line, voices); Make page's `renderAction` takes `keepEdits`; `makeView.timelineEdited`. Tests: `tests/engine/editor.test.mjs` |
| E3 | done | d50b20a | `/studio/[id]`: top bar (back, editable title, shape menu, saved state, undo and redo), left rail (Scenes, Text, Captions, Voice, Audio), panel area and a `@remotion/player` preview of `StudioEpisode` (browser only), with one shared playhead (`playhead.ts`, outside React state). `useTimeline`: every change goes through an E1 function, autosave about 1 s later with the version, "Changed elsewhere, reload" on a conflict, undo history of 100 steps (`lib/studio/editor-history.ts`). Scenes list (click jumps the preview). Crop or blurred fit choice under the preview after a shape change, with the warning past a third. `/studio` lists recent videos to edit. Entries: **Open in editor** on the Make page result and on Library videos, **Edit** on series episodes. `lib/studio/frames.ts`: frame thumbnails from Media Transformations. `@remotion/player` 4.0.448 added |
| E4 | done | 7079a0e | The timeline under the editor: tracks Text & graphics (2 lanes), Main, Captions, Voice, Music, with a ruler, a playhead you can scrub, zoom (fit, in, out) and scrolling that follows playback. Select (Shift adds) with the count shown; drag a clip to reorder (a gold marker shows where it lands), drag its edges to trim, drag text to move it or to the other lane, drag its edges to stretch, drag caption words to move or stretch them; drags snap to clip edges and the playhead. Toolbar: go to start, play, go to end, time, undo, redo, split, duplicate, delete, the Linked switch (on by default) and zoom, with a short shortcuts hint. Keys: Space, S, ←/→ (Shift: 10 frames), Delete, Ctrl/⌘+Z, Shift+Ctrl/⌘+Z (and Ctrl+Y). Filmstrip thumbnails from Media Transformations; waveforms on voice and music from `@remotion/media-utils` (decoded once per file). Every change goes through the E1 functions |
| E5 | done | f739b58 | Scenes panel: a card per clip (number, type, its narration or line, length, thumbnail, "Not made yet" for a planned clip). The selected card has **Versions** (pick another take, free; every clip cut from it shows the take), **Make again** / **Make it** (the price first, a link to get credits when short; saves first, then a render that keeps the edits and swaps the clip in; the editor waits and reloads when it's done), **Change to…** (the add menu; the new clip takes the old one's place and length), Duplicate and Delete. **+** between cards: Graphic (the R2a templates, starting with sample words), Animated still and AI clip (planned: free to add, made from the card), Stock clip (search, then copied to your files) and Upload (a picture, or an MP4/MOV video up to 60 s and 200 MB streamed to `PUT /studio/upload`). `useRun` follows a run with the Make page's poll; `editorBeatsAction` refreshes the clips' words, takes and prices |
| E6 | done | c263bea | Text panel: add Text, Lower third, Chat screen, Counter or Title at the playhead (on the free lane), edit its words, its kind and its from/to times, or delete it; the composition draws it in the video's graphics theme. Graphic clips: edit their words with the R2a Make page rules (`graphicFields` / `setGraphicFields`, then `editCard`); title cards too. End card: a switch and its words |
| E7 | done | 8a6427b | **Captions** panel: style (Big words, Highlight, Subtitles, Off), place (bottom, middle, top), size (S, M, L), fix any word's spelling (its timing stays), show or hide captions per clip. **Voice** panel: each narration line with **Re-voice** (the price first, then the engine's TTS for that line only and its captions made again; "Re-voice all changed"), the narrator voice list with previews (a new voice re-voices every line, price first), each character's line with **Remake clip with this line** (clip credits, price first). **Audio** panel: music mood (keep the track or a new one made at export), music volume, how much it dips under voices, each clip's own sound (volume and mute), fade out at the end. The composition now draws caption place, size and hidden clips, the fade out, and a sound's trimmed start (`remotion/studio`); `fillCaptionWords` gives a video made with captions off words to show. `revoicePriceAction` |
| E8 | done | a72d8ac | **Export** in the top bar: the price first (assembly credits for everything but the end card, the same as the engine holds), then it saves, calls `exportAction`, and follows the run with the Make page's poll (progress bar; you can keep editing). Done: **Download**, **Schedule** (the existing composer with the video filled in) and a place for the share link (W2). Failed: the message and "Your credits went back". The composition draws **crop or fit with a blurred background** after a shape change (`fitBox`, `blurFit`), with preview compositions `StudioReshape-16x9-crop` / `-blur`. The Make page asks **Keep my timeline edits** (default) or **Start over from the plan** when the timeline was edited |
| E9 | done | 24d2e73 | Phones and windows under 1024 px get the preview, a note that the timeline needs a bigger screen, Captions and Music tabs and a sticky Export (E-D13); a tablet held sideways gets the full editor. Empty and error states: not ready yet (the page), an older timeline (filled in by `normalizeEdl` with the plan when it opens), save conflict (banner with Reload), a run in progress (banner; edits wait for Make again), export failed (message and "Your credits went back"), and an error screen for the route (`error.tsx`). Tests cover every plan item: edits keep the EDL valid, parseEdl refuses foreign media, save with a stale version, export holds and settles, re-voice changes only its line, a remade clip swaps in, shape change crop and fit, migration/schema/snapshot. `npm run build` passes |
| W1 | done | abd389d | Public pages `/v/<slug>` (a video) and `/s/<slug>` (a series), outside the signed-in app: the video from the media host, the title, Made with CreatVid, Make one like this, and Watch the series when the series is shared too (W-D4). They read through `lib/studio/share.ts`, which finds rows only by slug and `shared = 1` and returns no email, prompt, credits or account fields; unknown, unshared or not-yet-finished slugs 404. Metadata: title, a frame as the link preview (1200 × 630), noindex (W-D2, one switch `WATCH_INDEXABLE`). `middleware.ts` lets only `/v/<slug>`, `/s/<slug>` and their `/remix` links through (`lib/studio/watch-path.ts`). Tests in `tests/engine/share.test.mjs` |
| W2 | done | 94a7333 | Share controls (`app/(app)/_components/Share.tsx`): a switch, the link with Copy link and Open, and for a video Share my idea (W-D3). They sit in the editor top bar and the Export panel (one state, so both agree), under the finished video on the Make page, on Library video tiles, and on the series page (shares the series page and its finished episodes). `setVideoShare` / `setSeriesShare` in `lib/studio/share.ts`, scoped by user id: only a finished video (or a series with a finished episode) can be shared; the slug is made the first time (random, skipping any slug a video or series uses) and kept when sharing goes off and on. Tests cover all of it |
| W3 | done | 5da01da | **Make one like this**: `/v/<slug>/remix` and `/s/<slug>/remix` (route handlers, `app/v/_components/remix.ts`) go to `/home?from=<slug>` and set a one-hour `cv_from` cookie, so a visitor who isn't signed in keeps the slug through sign-up (the sign-in redirect keeps only the path). Home reads `?from=` or the cookie (`remixFrom`), loads `remixSeed` (shared rows only) and fits it to the user (`seedForUser`: a tier their plan doesn't unlock falls back to Better, a preset not on their shelf is dropped). The Create box starts with the video's format, look, length, shape, tier, music, captions and visuals, and the idea only when Share my idea was on; a preset video opens that preset's sheet with its chip picks and settings. A line above says it was filled in; the cookie and `?from=` are cleared once filled. `seedFrom` now keeps only a preset's own chip picks, and a target of 0 s maps to 30 s (it gave 15 s). Tests: unshared slugs 404, sharing off hides the page and the seed, no private fields in page data or seed, the prefill (settings, idea only when shared, series never the idea, preset chips only, locked tier), the remix redirect and cookie, the middleware paths. `npm run build` passes |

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
- **E4 a click on the timeline** selects what is under it and moves the playhead there; a click on empty track clears the selection. Delete removes selected clips and texts (one undo step); caption words and sounds are changed in their panels.
- **E4 sounds on the Voice track** are not dragged on their own: they follow their clip (Linked) and are changed in the Voice and Audio panels, so a line can't drift off its picture.
- **E5 adding an AI clip or a still costs nothing**: it is a planned clip in the plan and a placeholder on the timeline. Its card then offers **Make it** with the price first (a render that keeps the edits), so nothing is spent without a price on screen.
- **E5 while a clip is being made** the editor saves first and then waits (edits are paused, with a banner), because the run swaps the new clip into the stored timeline; it reloads the timeline when the run ends. Opening the editor while a video is being made waits the same way.
- **E5 video uploads** go to `PUT /studio/upload` (inside `app/(app)`, the editor's own route): MP4 or MOV only (checked by the file's first bytes), at most 200 MB (counted while streaming) and 60 s (read by the browser and checked by the route), streamed to `studio/<user>/uploads/<uuid>.mp4` with the existing multipart R2 upload. The browser's length is trusted for the clip's own length; a wrong one only makes the clip hold or end early. Pictures use the existing image upload.
- **E5 Change to…** uses the add menu. A new clip takes the old one's place; stock, a still or a graphic take its length; an uploaded video keeps its own length, cut to the old length when longer.
- **E6 text fields** change the timeline when they lose focus (or on Enter), like the title, so one change is one undo step.
- **E7 caption styles** in the editor are the four a timeline can draw (Big words, Highlight, Subtitles, Off). The Create box's fifth, **Auto**, is a choice made when the video is planned (big words for narration, subtitles for dialogue), so an existing timeline already has one of the four.
- **E7 captions turned on** for a video made with captions off: that video kept no word times, so the words of each narration line are spread over the line by their length (`fillCaptionWords`). Re-voicing a line gives it exact times.
- **E7 caption place**: Bottom is where R1–R3 drew captions, so older videos look the same. Middle and Top move them; S/M/L scale them 0.8/1/1.2.
- **E7 re-voice price** comes from the server (`revoicePriceAction`, the same `revoiceCredits` the engine holds), shown in a confirm before anything is spent.
- **E7 a new music mood** is stored on the timeline (`music.remake`) and made by the engine during Export (E2). The preview plays the current track until then.
- **E7 fade out** darkens the picture and lowers every sound (clips, voice, music) over the last second; the music's own short fade at the end stays as before.
- **E8 export with clips not made yet** is held back with a note ("Make them from Scenes first"): a planned clip would otherwise export as a placeholder card.
- **E8 blurred fit** draws a blurred, darkened copy of the clip over the whole frame and the clip whole in its original shape on top (a video is decoded twice, muted behind). It applies only when the shape changed and Fit is picked; crop stays the default, so older videos render as before.
- **E8 preview compositions** for the shape change are registered in `remotion/Root.tsx` next to the other Studio previews (R2a added them there the same way); nothing else in Root changes.
- **E8 the Make page** shows the keep-or-start-over choice right under Render only when the timeline was edited; a single clip's Make again there keeps the edits by the same choice.
- **E9 the layout switch** is by window width (1024 px), read in the browser; the server renders the full editor first, so a phone switches to its layout right after loading.
- **E3–E9 were checked in a browser** with a throwaway page that renders the editor with the fixture timeline (not committed): drag, trim, split, reorder, add, captions, shape and the phone layout. The signed-in page itself needs D1 and a session, which this sandbox doesn't have.
- **W1 the link preview** is a frame of the video cut to 1200 × 630 by Media Transformations, with the title as the preview's title, not a drawn card: drawing one (next/og) on the Worker is untested here and adds weight. The poster is the same frame at 720 px.
- **W1 a series page** lists only finished episodes, in order, and 404s until at least one is finished. A series' episodes are watched on the series page; each episode gets its own `/v/` link only if it is shared itself.
- **W1 the public reads** use plain SQL on D1 with `shared = 1` in every statement (no `systemDb`, which ESLint keeps out of `lib/studio`). They are the only Studio reads not scoped by user id.
- **W1 the middleware pass** matches the exact slug shape (10 base62 characters), so `/v/anything-else` still goes through the normal guard (and then 404s).
- **W2 the slug stays** when sharing is turned off (W-D1 says off makes the link 404; it does). Turning it back on gives the same link, so links already sent work again. A never-shared video gets no slug.
- **W2 sharing needs a finished video** (or, for a series, one finished episode): the Share button only shows where a video exists, and the server refuses otherwise with a short reason.
- **W2 the clip placeholder** in the preview (a clip added in the editor but not made yet) said "Beat 1"; it now says "Clip 1" (plain words rule). It's in `remotion/studio`, so it ships with the Studio Remotion site redeploy already on the owner list.

- **W3 the remix cookie** (`cv_from`, one hour, `SameSite=Lax`, not httpOnly so the Create box can clear it) carries only the slug. Home still reads the seed through `remixSeed`, so an unshared or unknown slug fills nothing; it never trusts the cookie for anything else.
- **W3 the remix route doesn't read the database**: it only checks the slug's shape and redirects. Whether the video is shared is checked on Home, at the moment the Create box is filled.
- **W3 a preset video** opens the preset's sheet (its chip picks and settings, and the idea in its text field when shared) instead of the plain Create box, because a preset's recipe only applies through the sheet. If the preset isn't on the user's shelf, the plain box gets the settings.
- **W3 a series link** fills the settings of its first episode as an **Episode**, never with an idea (a series page shows no single idea).
- **W3 the saved defaults** from Settings (length, shape, tier) don't override a seed; they apply as before on a normal visit to Home.
- **W3 was not clicked through in a browser**: the signed-in Home needs D1 and a session, which this sandbox doesn't have. The redirect, cookie, seed and prefill logic are covered by tests; the Create box and preset sheet changes only set their starting state.
- **Two sessions built W3 at the same time.** This session's W3 push was refused because the branch already had a W3 (5da01da, with the checklist). The branch keeps that one: the second copy was merged in, with every conflict resolved to the version already pushed, so the files are unchanged. Tests, type check and lint pass on the result.

## Owner to do

- Apply migration `0006_r4_editor_share.sql` to dev D1 (after `0005` if not done yet). Commands at the end.
- Redeploy the Studio Remotion site (`creatvid-studio-dev`): the composition draws caption place, size and hidden clips, the fade out, a sound's trimmed start (E7) and crop or blurred fit (E8). Commands at the end.
- Redeploy the Studio engine (new endpoints `/timeline/export`, `/lines/revoice`, `/stock/search`, `/stock/copy`; the Workflow runs exports). No new settings or bindings.

## Known gaps

- Waveforms need the media host to allow the app's origin (CORS) for audio files; without it the Voice and Music tracks show no waveform and nothing else breaks. Thumbnails need Media Transformations on the media host (already on, per R2).
- An uploaded video's own length is the one the browser reads before upload; the route checks it is 60 s or less but can't measure the file itself in the Worker.
- Waveforms decode the whole audio file in the browser; very long narration files make the first look at the Voice track slow.
- The video's address on the media host contains the owner's account id (an opaque id, not the email), as every Studio video address does. The watch page shows that address in its player. Re-keying public copies under a neutral path would hide it; it isn't in the plan's private list (email, prompt, credits), so it is left as is.

## Verification checklist (for the owner, one stretch)

Run these on your machine. Nothing here was run by the cloud run except step 1 (tests, type check, build).

**1. Pull, install, test** (`studio-r4` includes everything from `studio-r2-r3`, so this covers R2a to R4)
```bash
git fetch origin && git checkout studio-r4 && git pull
npm install
npx tsc --noEmit -p .
npm run test:studio-engine && npm run test:studio-providers && npm run test:studio-db
npm run build
```

**2. Apply migrations 0005 (if not done yet) and 0006 to dev D1** (columns and two unique indexes, no table rebuild)
```bash
npx wrangler d1 migrations list creatvid-dev --remote --config wrangler.studio-dev.jsonc     # shows 0006_r4_editor_share (and 0005 if not applied) as pending
npx wrangler d1 migrations apply creatvid-dev --remote --config wrangler.studio-dev.jsonc    # same as: npm run studio:db:migrate:dev
npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc \
  --command "select name from pragma_table_info('studio_episodes') where name in ('share_slug','shared','share_idea')"   # 3 rows
npx wrangler d1 execute creatvid-dev --remote --config wrangler.studio-dev.jsonc \
  --command "select name from pragma_table_info('studio_timeline') where name = 'edited'"   # 1 row
```

**3. Redeploy the Studio Remotion site** (`creatvid-studio-dev` only, never `creat-vid`, never `npm run remotion:lambda:deploy-site`)
```bash
npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
npx remotion lambda sites ls --region us-east-1      # the Serve URL for REMOTION_SERVE_URL below
```

**4. Redeploy the engine** (dev engine only; no new settings or bindings)
```bash
# mock first (everything $0; stock search returns the fixture clip):
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc
# later, live (runbook §2 has each switch):
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc \
  --var PROVIDER_MODE:live --var PLANNER_MODE:live --var ASSEMBLY_MODE:lambda --var STOCK_MODE:live \
  --var REMOTION_SERVE_URL:<creatvid-studio-dev serve url> --var PROVIDER_MAX_USD_PER_DAY:20
```

**5. Look at the new compositions** (no Lambda)
```bash
npm run remotion:studio
```
Open `StudioReshape-16x9-crop` and `StudioReshape-16x9-blur` (crop and blurred fit after a shape change).

**6. Mock run (free; engine deployed without live vars)**: `npm run dev`, signed in with a Studio account:
- open a finished video in the editor (**Open in editor** on its Make page, or `/studio`)
- reorder a clip (drag), trim an edge, split at the playhead (S), add a Graphic with **+**, fix a caption word in Captions
- undo and redo; open the same video in a second tab, edit both, and see "Changed elsewhere, reload"
- Voice: edit a narration line, **Re-voice** (the price shows first)
- change the shape 9:16 → 16:9 and pick **Fit with a blurred background**
- **Export** (the price first, then progress, then Download and Schedule)
- turn on **Share**, tick **Share my idea**, copy the link, open `/v/<slug>` in a private window: the video, the title, Made with CreatVid, no name or email; view the page source and check it has `noindex`
- press **Make one like this** in the private window: sign-up first, then Home with the Create box filled in (settings and the idea), and the line "Filled in from the video you watched"
- turn Share off and reload `/v/<slug>`: it 404s
- on a phone (or a window under 1024 px): the editor shows the preview, Captions, Music and Export
- a series: **Share** on the series page, open `/s/<slug>`; a shared episode shows **Watch the series**

**7. Live, when budget allows** (live engine from step 4)
- export one edited video
- re-voice one narration line

**8. Send what's wrong**, with the editor or watch page link, and it gets fixed on this branch.

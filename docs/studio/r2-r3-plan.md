# Studio R2a, R2b and R3: plan (for one approval, then one cloud run)

**Status:** draft for owner approval (2026-12-07).
**Builds on:** R1a (engine, planner, Make page, `/lab`), the Q Lab 1 fixes and frame chaining (`653c2c4`).
**Runs:** in one cloud session, phase after phase, with no stops for questions. See `docs/studio/cloud-run-rules.md`. Every choice below has a default. The run uses the default and writes down anything it had to decide in `docs/studio/r2-r3-progress.md`.

| Phase | What you get | Steps |
|---|---|---|
| **R2a** | Cheap clip types: motion graphics, animated stills (2.5D), stock footage, and videos that mix them | A1–A7 |
| **R2b** | Presets: 9 one-tap formats on Home and `/presets` | B1–B5 |
| **R3** | Saved characters you reuse anywhere, plus series with episodes | C1–C7 |

---

## 0. Decisions, with the default the run will use

Change any line before you approve. Anything not changed is taken as approved.

| # | Question | Default |
|---|---|---|
| D1 | Stock footage source | **Pexels + Pixabay** (Classic already has the code). Storyblocks later, if you get an API licence. |
| D2 | How do motion graphics get made? | A **fixed template library** in Remotion. The planner only fills in words, numbers and colours. It never writes code. |
| D3 | How do users pick cheap visuals? | A new **Visuals** pill in the Create box: **Auto · AI video · Animated stills · Graphics & stock**. On Auto, the planner picks per clip: drama and characters get AI video, narration and explainers get a mix. |
| D4 | 2.5D depth effect | Stills always get a camera move (push in, pull out, pan). The **parallax layer** (subject cut out and moving over the background) uses a background-removal model. It stays in mock until you confirm the model id and price. Without it, stills still work with camera moves. |
| D5 | New looks | Add **2D cartoon**, **Storybook** and **Comic** to Look (8 → 11). They work for AI video and stills. |
| D6 | Preset list | Your 8 approved presets, plus **Your pet starring in…** as #9, which shows off photo upload. Remove #9 if you don't want it. |
| D7 | Where presets live | In code (`lib/studio/presets.ts`, typed and tested). The existing `studio_presets` table can only hide or reorder them, so you can switch one off without a deploy. |
| D8 | Preset covers | A gradient card with an icon and the preset's name until real sample videos exist. Making those costs provider money, so it waits until after the run. |
| D9 | Does a preset render straight away? | No. A preset opens the same Plan screen as now, so the user sees credits before spending. |
| D10 | Fan characters and celebrities | No preset depends on them. The planner still accepts them in free prompts, as today. |
| D11 | Saved characters per plan | **Unlimited** on every plan. Making one from a description costs credits (2 images + a voice sample). Uploading photos costs the same image credits. |
| D12 | Real-person photos | A required checkbox when uploading: "This is me, or I have this person's permission." |
| D13 | Characters from a finished video | Kept but **hidden** until the user taps **Save character**. The library shows only saved ones. |
| D14 | Series bible | Drafted by the planner model (GLM 5.4 now) from episode 1. It is editable, and updated automatically after each new episode. |
| D15 | Series posting | Stores a release plan (cadence, time, platforms). Each finished episode gets a **Schedule** button with the next free slot filled in. Automatic posting comes later. |
| D16 | Dubbing / other languages | Not in this run. |
| D17 | Long films (3–10 min) | Not in this run (R7). |
| D18 | Tier for new formats | Templates and stock cost **no video-model credits**, only the assembly cost per second. Stills cost image credits. Both use the existing credit formula. |

---

## R2a: cheap clip types

**Why:** today every clip is an AI video, the expensive part. Explainers, motivation videos, narrated stories and 2.5D stories can be made mostly from graphics, stills and stock at a fraction of the cost. Text drawn by Remotion stays sharp, while video models garble it. The plan already has the beat sources `stock`, `template` and `still`, but only `ai_video` and title cards are built.

### A1. Template library (Remotion)
- New `remotion/studio/templates/`, with one component per template, and `lib/engine/templates.ts` (catalog: id, props with limits, min and max seconds, which formats use it). Remotion code uses **relative imports**.
- **10 templates:**
  1. **title card** (exists)
  2. **kinetic text:** words appear in time with the narration
  3. **list / top N**
  4. **big number / stat**, counting up
  5. **bar chart**
  6. **A vs B comparison**
  7. **quote card**
  8. **chat / phone screen** (exists as an overlay; also a full beat)
  9. **split-screen counter** (exists as an overlay; also a full beat; sample v1)
  10. **timeline / steps**
- **Themes:** `dark` (graphite and gold), `light`, `bold` (one strong colour picked by the planner from a fixed set). The preset or the planner picks one per video, and it is the same for the whole video.
- **Plan contract:** `beat.template = { id, theme?, props }`. `parseEpisodePlan` checks props against the catalog: text lengths, item counts, numbers. An unknown template or bad props becomes a title card with a plan note. It never fails the video.
- A Remotion Studio preview composition for every template with sample props, so you can see them all with `npm run remotion:studio` without Lambda.

### A2. Animated stills (2D / 2.5D)
- `source: "still"`: one image, drawn at the video's shape:
  - with the cast references (`IMAGE_ROLES.firstFrame`) when cast are in it
  - from text (`IMAGE_ROLES.frameText`) when they aren't
- `beat.motion`: `push-in | pull-out | pan-left | pan-right | parallax`. Remotion draws it.
- **Parallax:** a background-removal job gives the subject layer. The subject moves a little more than the background, which carries a light blur. It is mock-only until you confirm the model (D4). If it fails, the still falls back to a push-in.
- The image prompt reuses `firstFramePrompt` with the look, and the new looks (D5) work here too.
- Credits: the image (and cut-out) cost through the existing formula, plus the assembly overhead.

### A3. Stock footage
- Port the search from `lib/stock-video/` (Pexels, Pixabay, scoring) into a Worker-safe module in `lib/engine/` that uses `fetch`, not Node APIs. Classic's files stay untouched.
- The planner writes `beat.stock = { query, orientation }` per beat. The engine searches, picks the best-scoring clip of the right shape and length, and copies it to R2 (streamed, never buffered).
- New engine settings: `PEXELS_API_KEY` and `PIXABAY_API_KEY` (secrets you set), and `STOCK_MODE=mock|live`. In mock, the clip is the fixture clip.
- Nothing found: the beat becomes an animated still (A2), with a plan note.

### A4. Planner: picks the clip type
- Add the Visuals choice (D3) to the brief and the planner input.
- Planner rules, per format:
  - Drama and clip: AI video.
  - Narrated: stills and AI video. Moments with lists or numbers become templates.
  - Explainer: stock and templates.
  - Motion: templates only.
  - A user's Visuals choice always wins.
- Faces that speak lines must be AI video (lip-sync). A still or stock beat never carries dialogue, only narration.
- The JSON schema gains `source`, `template`, `motion` and `stock` per beat. The prompts get the template catalog as a short list.
- New formats in `STUDIO_FORMATS`: **Explainer** and **Motion graphics**.

### A5. Engine and assembly
- The engine runs stills (image job, then optional cut-out) and stock (search, then copy) as asset steps. Templates need no job.
- The EDL gains: `image` clips with a motion, `template` clips with props, stock clips (trimmed, or looped when short). Captions, narration and music work as now.
- Credits: holds only for jobs that really run. The estimate on the Make page shows the cheaper total.

### A6. Make page and Create box
- **Create box:** the Visuals pill (D3) and the 3 new looks.
- **Make page, each beat card:**
  - a chip saying what it is: AI video / Still / Stock / Graphic
  - **Change to…** to switch a beat between the types it can use, with credits updated
  - for graphics, the text fields of the template; for stills, the motion menu
- **Lab:** the source shows in the beat list.

### A7. Tests, docs
- Tests:
  - every template's props check
  - the planner picks sources per format
  - Visuals choice wins
  - dialogue never lands on a still
  - stock fallback to a still
  - parallax fallback
  - EDL for mixed videos
  - credits for a stills-only video
- Update `docs/studio/r1a-runbook.md` with:
  - the new settings (`STOCK_MODE`, the stock keys, the cut-out model)
  - **redeploying the Studio Remotion site** (`creatvid-studio-dev`, never Classic's site), because the composition changed

---

## R2b: presets

### B1. Preset catalog (`lib/studio/presets.ts`)
Each preset is data:
- id, name, one line, icon, cover style
- inputs (a text field with an example, optional photo, choice chips)
- defaults: format, look, length, aspect, tier, captions, music mood, visuals
- a **planner recipe**: extra instructions for story shape, hook, number of beats, ending and the templates to use
- a **series hook**: what episode 2 continues from

| # | Preset | User gives | Defaults | Recipe in short |
|---|---|---|---|---|
| 1 | **Glow-up revenge** | who gets betrayed, by whom; optional photo | 3D animated · 30 s · 9:16 · Better · Big words · Dramatic | betrayal → low point → glow-up → payoff; phone-screen overlay for the betrayal; ends on the twist |
| 2 | **Food & object comedy** | which foods or objects, and the situation | 3D animated · 60 s · Better · Big words · Quirky | objects with faces and human bodies; voiced dialogue; absurd escalation; 3 jokes, last one biggest |
| 3 | **Romance drama series** | premise; era chips (90s, today) | Cinematic · 60 s · Better · Highlight · Dramatic | two leads, a misunderstanding, a near-moment; ends "To be continued…" (series hook) |
| 4 | **Narrated story** | a topic or "what if" | Cinematic · 60 s · Visuals Auto (mostly stills) · narrator · Big words · Cinematic | hook question in the first line; 3 acts; a closing line that lands |
| 5 | **Anime moment** | the scene or feeling | Anime · 30 s · Better · Highlight · Lofi | one emotional turn; quiet → peak → soft ending |
| 6 | **Split-screen motivation** | 3 words or a topic | Motion graphics · 30 s · templates only · no voice · Action | split-screen counter (sample v1); numbers rise; final card with the lesson |
| 7 | **Hero action** | the hero and the threat | Cinematic · 30 s · Best if the plan allows, else Better · Subtitles · Action | an **original** hero (never a known character); 3 escalating moves; a landing pose |
| 8 | **Explainer** | the topic | Explainer · 60 s · Graphics & stock · narrator · Big words · Inspirational | hook, 3 points with list, stat and comparison templates, 1-line summary |
| 9 | **Your pet starring in…** | pet photo (required); genre chips (heist, space, romance, action) | Cinematic · 15 s · Good · Big words · genre music | the pet is the cast member from the photo; a one-scene movie moment |

### B2. Server side
- `CreateBrief` gains `presetId` and `presetInputs`. `checkBrief` validates them against the preset. The defaults fill any setting the user didn't touch.
- The recipe is added to the planner prompts (story and shots passes). `studio_projects.source_preset` stores the preset.
- `studio_presets` rows (optional) can hide or reorder presets. No row means shown, in code order.
- Tier lock still applies: a preset that defaults to Best drops to Better below Pro.

### B3. Screens
- **`/presets`:** a grid of preset cards (cover, name, line, "from N credits"). This replaces the empty state.
- **Home:** a preset shelf (horizontal row) under the Create box. The **Presets** entry chip in the Create box scrolls to it.
- **Preset sheet** (opens from a card): the preset's fields, the photo upload with the consent box (D12), the main settings collapsed under "Settings", and **Make it**. It goes to the Plan screen (D9).
- **Result:** the Make page and Library item get **Make another** (same preset) and **Make it a series** (wired in R3; until then it is hidden).

### B4. Credits shown
"From N credits" = the preset's defaults through the existing estimate. Tests check that the number is what the Plan screen shows for the default length.

### B5. Tests
- every preset gives a valid plan with the mock planner
- the recipe reaches the prompts
- inputs are checked and the photo is the user's own
- tier fallback
- hidden presets don't show
- the "from" credits match the estimate

---

## R3: saved characters and series

### C1. Data (migration `0005_r3_cast_series.sql`)
Add it to `lib/db/schema/studio.ts` and the drizzle snapshot in the same commit.
- **`studio_cast`** gains:
  - `look` (fixed description)
  - `headshot_key`, `full_body_key`
  - `voice_sample_key`
  - `source` (`upload | generated | from_video`)
  - `saved` (0/1)
  - `consent` (0/1)
  - `archived`
  - `origin_episode_id`

  Old rows: `saved = 0`.
- **`studio_episodes`** gains `summary` (one paragraph, for the bible and "previously").
- `studio_series_bible` and `studio_release_plan` already exist and are used as they are.

### C2. Character library
- New Library tab, **Characters**. Each card has a face, name, voice (with a play button) and "used in N videos".
- **New character**, two ways:
  - **Upload 1–4 photos**, with the consent box. A headshot and full body are made from the photos.
  - **Describe** the character. A headshot and full body are made from text.

  Then pick a voice (the existing ElevenLabs catalog, with previews). This runs a small engine job: images plus a voice sample, with a credit hold, settled at the end. The price is shown before it starts.
- Edit the name, look, voice; regenerate the pictures; archive.
- **Save character** on any finished video's cast list (D13).

### C3. Using saved characters
- **Create box:** a **Cast** pill to pick saved characters (a max of 4 per video).
- The brief carries `castIds`. The planner must use those characters with their exact names and looks, and may add others.
- The plan's cast entries come with their saved references and voice, so no new sheet is made (the assets step already skips cast that have references). This extends `carryCast`.
- Preset #9 and any upload with a pet or person can save straight into the library.

### C4. Make it a series
- Finished video → **Make it a series** opens a setup sheet. It is filled in from the video:
  - title
  - episode length and aspect
  - cast (saved automatically)
  - **bible draft** (D14): characters, world, plot so far, open threads
  - release plan (D15)
- This turns the project into `format = 'series'`. The video becomes episode 1.

### C5. Series workspace (`/series`, `/series/[id]`)
- **`/series`:** your series as cards. This replaces the empty state.
- **`/series/[id]` tabs:**
  - **Episodes:** list with status, plus **Write episode N** (optional direction for this episode)
  - **Bible:** editable
  - **Cast:** the series' characters from the library
  - **Schedule:** cadence, time, platforms, and the next slots
- **Write episode N:** a new episode with the series settings. The planner gets:
  - the bible
  - the last episode's summary and its final moment (continuity `endsOn`)
  - the open threads
  - the locked cast, look, voices and tier

  It goes to the Make page as now.
- After an episode is ready:
  - a small planner call writes its `summary`
  - it updates the bible (plot so far, open threads) and bumps its version
- Each ready episode has a **Schedule** button. It opens the existing schedule composer with the next slot from the release plan and the series' platforms.

### C6. Optional "Previously on…"
A 2–3 s title-card template at the start of episode 2+, from the summary. **Off by default**, with a switch in the series settings.

### C7. Tests
- migration and schema match (the existing `test:studio-db` style)
- library CRUD and consent
- the character job holds and settles credits
- saved cast reach the plan with references and voice
- the planner gets the bible and the last ending
- the bible update after an episode
- release plan next-slot times (US time zones)
- Make it a series converts a project and keeps episode 1

---

## What you verify after the run (one stretch)

1. Pull the branch, `npm install`, run the tests (the commands in `cloud-run-rules.md`).
2. Apply migration `0005` to dev D1 (the command will be in the runbook).
3. Set the engine settings (`STOCK_MODE`, the stock keys) and redeploy the engine. Redeploy the **Studio** Remotion site.
4. `npm run remotion:studio`: look at all 10 templates and the still motions.
5. Mock run (free):
   - one video per new format
   - each preset
   - a saved character in two videos
   - Make it a series → episode 2
6. A few real runs, when budget allows:
   - an explainer (stock + templates, almost no provider cost)
   - a narrated story (stills)
   - one preset on Better
   - episode 2 of a series
7. Send me what's wrong, and we fix it here.

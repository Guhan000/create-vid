# Studio R7: long videos (for one approval, then one cloud run)

**Status:** draft for owner approval (2026-12-08).
**Builds on:** `revamp-v1` at `a7c35af` (R1a–R4 merged: the engine, presets, characters, series, the editor, share pages). R2a–R4 aren't tested yet.
**Runs:** unattended in the cloud under `docs/studio/cloud-run-rules.md` (the R7 row): branch `studio-r7`, progress in `docs/studio/r7-progress.md`. Every choice has a default below.

**Three kinds of long video, one mechanism.** A long video is a project whose episodes are **chapters**, plus one **cut** that joins them:

| Kind | What it is | Made from | Rough provider cost, 10 min |
|---|---|---|---|
| **Season cut** | A finished series joined into one video, with chapter cards | Episodes already made (assembly only) | ~$0.15 |
| **Long explainer** | Documentary, "how it works", top-N, essay | Narration, stock, graphics, animated stills (R2a); AI clips only if picked | ~$1–3 |
| **Long story film** | A 3–10 min story told in chapters, the same cast and plot throughout | Chapters planned with a bible (R3). By default a mix: stills for calm moments, AI video (Good) for action and lines | ~$5–8 (all Good ~$15+, all Better ~$50+) |

| Steps | What |
|---|---|
| L1 | Data: chapters and cuts |
| L2 | The join (shared by all three kinds) and long renders on Lambda |
| L3 | Season cut from a series |
| L4 | Planning a long video: outline, then chapters |
| L5 | Making a long video: chapters, then the cut |
| L6 | The long-video page |
| L7 | Tests, runbook |

---

## 0. Decisions, with the default the run will use

| # | Question | Default |
|---|---|---|
| L-D1 | Who gets long videos | **Pro and above**, for all three kinds (roadmap §6). Lab emails are exempt. Below Pro, the Create box's **3–10 min** shows a lock with "Pro plan or higher". |
| L-D2 | Lengths | Long explainer and story film: **3, 5 or 10 min** (the Create box's "3–10 min" opens a small picker). Season cut: up to **30 min**. |
| L-D3 | Chapters | **3–8 chapters**, each **45–150 s**. The outline picks how many from the length: about 3 at 3 min, 5 at 5 min, 8 at 10 min. |
| L-D4 | Tiers | Good and Better only. **Best is not offered for long videos** (owner, 2026-12-04). Default **Good**. |
| L-D5 | Visuals default | Long explainer: **Graphics & stock**. Story film: **Auto**, which for long films means stills for calm moments and AI video for action and spoken lines. The user can change it. |
| L-D6 | Which format makes which kind | Length 3–10 min with **Explainer** → long explainer. With **Narrated**, **Drama**, **Long film** or **Auto** → story film. **Clip** and **Motion graphics** aren't offered at that length. |
| L-D7 | Planning | An **outline pass** first: title, logline, chapters (title, summary, length, places, cast, how it ends). Then a **bible** from the outline (R3's), then each chapter is planned like a series episode, with the bible and the chapter before's ending (R3 `seriesContext`). The user sees the whole outline and total credits before anything is made. |
| L-D8 | Voice, music and captions | One narrator voice for the whole video (locked in the project). The **same music mood in every chapter**, with a 1 s crossfade at each join (no single 10-min track: music models cap well below that). The same caption style throughout. |
| L-D9 | Making | **Make all** runs chapters **2 at a time**, then the join. Each chapter holds its own credits when it starts, so a failure costs only that chapter. **Make all** first checks that the balance covers the whole estimate; if not, it says how much is missing. Chapters can also be made one by one. |
| L-D10 | The cut | Stored as an episode of the project with `kind = 'cut'` (number 0). So download, Library, Schedule and the share page work on it as on any video. Library lists the cut, not its chapters. |
| L-D11 | Chapter cards | **On by default**: a 2 s title card ("Chapter 2 · The Storm", or "Episode 2 · …" in a season cut) at each join. Each chapter's own end card and "Previously on" card are dropped. One end card at the end of the cut, if the project has one. |
| L-D12 | YouTube chapters | The result shows a **YouTube chapters** list ("0:00 Chapter 1 · …") with Copy. YouTube needs the first at 0:00, at least 3 chapters and each 10 s or longer. The list is shown only when those hold. |
| L-D13 | Shape of a season cut | The series' shape. Option **Wide for YouTube (16:9, blurred fit)**, using R4's fit. |
| L-D14 | Editing | Chapters open in the editor like any video. The **cut itself isn't edited** in v0. Its page says "Edit a chapter, then **Put together again**". A 10-min timeline is too heavy for the browser editor today. |
| L-D15 | Long renders on Lambda | The shared function times out after **240 s**, too short for joining a long video. A **second Remotion function with a 900 s timeout** is used for anything over 3 min (`REMOTION_LONG_FUNCTION_NAME`). The owner deploys it once; it doesn't touch Classic. Without it, long joins are refused with a clear message. `framesPerLambda` grows with length, so one render uses at most about 150 Lambdas. |
| L-D16 | Season cut credits | The assembly rate per second, the same as "Put together again". No video-model credits. |
| L-D17 | Updating a season cut | **Make the season cut** again later includes new episodes. The old cut file stays in R2; the cut row points to the newest. |

---

## L1. Data (migration `0007_r7_long.sql`)
Columns only, plus `lib/db/schema/studio.ts`, the snapshot and the code that uses them, in one commit.
- `studio_episodes.kind`: `episode` (default) | `chapter` | `cut`. No CHECK (it would rebuild the table); code validates.
- `studio_projects.outline`: JSON, default `'{}'`. The long video's outline: title, logline, chapters with summary, length, places, cast and ending.
- Every query that lists videos is updated: Library, `/studio`, series episodes, presets "Make another", share and the watch pages. A `chapter` is hidden as a single video. A `cut` shows as the project's video.
- `studio_projects.format` already allows `longform` (story film and explainer) and `series` (season cut).

## L2. The join, and long renders
- **`lib/engine/join.ts`** (pure): builds one EDL from the chapters' stored timelines (R4 `studio_timeline`, `normalizeEdl` for older ones), in order:
  - each chapter's clips, cards, overlays, sounds and caption words moved by its start time
  - each chapter's end card and "Previously on" dropped
  - a chapter card at each join (L-D11)
  - music crossfaded over 1 s at each join
  - one end card at the end
  - the YouTube chapters list (L-D12)
- It checks the result with R4's `edlProblems`. A chapter with no finished video stops the join with "Chapter 3 isn't made yet".
- **Engine:** `POST /cuts/start` (same token) runs a Workflow `kind: "cut"`: one assembly hold for the cut's seconds, the join, `runAssembly`, then the output on the cut episode. It's polled like an export.
- **`lib/engine/assemble.ts`:**
  - anything over 180 s uses `REMOTION_LONG_FUNCTION_NAME`
  - `framesPerLambda = max(240, ceil(frames / 150))`
  - with no long function set, a long render fails with a message naming the setting
- Mock assembly works as today: the first clip stands in.

## L3. Season cut
- Series page (`/series/[id]`): **Make the season cut** opens a sheet with:
  - the finished episodes (all picked; untick to leave one out)
  - chapter cards (on)
  - shape (series shape, or **Wide for YouTube**)
  - the price
- It creates or updates the cut episode, then `/cuts/start`.
- The series page shows a **Season cut** card: the video, its length, Download, Share, Schedule, YouTube chapters, and **Make it again** (L-D17).

## L4. Planning a long video
- Create box: **3–10 min** opens a picker (3, 5 or 10 min). It is locked below Pro (L-D1). Formats and Visuals follow L-D5 and L-D6. Best is hidden at that length.
- `checkBrief`: long lengths need Pro+ (server side, like `tierBlocked`), a format from L-D6, and Good or Better.
- **Outline pass** (`lib/engine/outline.ts` + prompts):
  - **Story films:** acts across chapters, a hook in chapter 1, an ending that lands in the last chapter, the same cast throughout.
  - **Explainers:** a hook, then one idea per chapter, a summary at the end.
  - The JSON schema rides in the system message like the other passes.
  - The mock planner builds an outline in code at $0.
- From the outline:
  - the bible (R3 `draftBible`, or its code fallback)
  - the project `format = 'longform'`
  - chapter episodes `kind = 'chapter'`, number 1…n, each with its length and summary
  - the cut episode (`kind = 'cut'`, number 0)
- Each chapter is then planned with the existing planner as a series episode: the bible, the chapter before's summary and ending (R3 `seriesContext`), the chapter's own summary as its brief, and the locked cast, look, voice, music mood, captions and tier.
- Saved characters (R3) and presets work as before. A preset only applies to short videos in R7.

## L5. Making a long video
- Engine Workflow `kind: "film"` (`POST /films/start`):
  - runs the chapters that aren't ready, **2 at a time**, each as its own episode run (its own instance and holds), polling D1 between `step.sleep`s
  - then the join (L2)
  - a chapter that fails stops the join; the others are kept
  - **Make all** again makes only what's missing
- **Make all** checks the balance against the whole estimate first (L-D9).
- Spend cap: the daily `PROVIDER_MAX_USD_PER_DAY` still applies. The runbook says to raise it on dev before testing a live 10-min film.

## L6. The long-video page
`/make/[id]` for a `longform` project shows the outline instead of the clip list:
- the title and logline
- one row per chapter: number, title, summary, length, its clip mix (R2a chips), credits, status
- **Open** (the chapter's own Make page)
- **Edit outline:** rename, change a summary or a length, add or remove a chapter (within L-D3), **Write the outline again**. A chapter's plan is redone only if its summary changed.
- **Make all**, with the total and the balance
- live progress per chapter, then the cut's progress
- **Result:** the video, Download, Share (R4), Schedule, **YouTube chapters** with Copy, and **Put together again** (after editing a chapter)

## L7. Tests, runbook
- **Tests:**
  - migration, schema and snapshot match
  - chapters hidden from Library, the cut shown
  - the join (offsets, cards dropped and added, crossfades, end card, chapters list rules)
  - a chapter missing stops the join
  - the long function picked over 180 s, `framesPerLambda` scaling, the refusal without a long function
  - outline → chapters (counts and lengths from L-D3), and chapters get the bible and the ending before
  - Pro+ lock server side, and Best refused at long lengths
  - **Make all**: the balance check, 2 at a time, resuming after a failure, the cut at the end, all in mock
  - season cut end to end in mock
  - share and the watch page for a cut
- **Runbook additions:**
  - migration 0007
  - the long function (below)
  - `REMOTION_LONG_FUNCTION_NAME`
  - raising the spend cap for a live long test

**The long Remotion function** (owner, once; it doesn't touch Classic's function or site):
```bash
npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1
npx remotion lambda functions ls --region=us-east-1   # copy the new name (…-900sec) into REMOTION_LONG_FUNCTION_NAME
```

---

## What you verify after the run
1. Pull `revamp-v1` after merging `studio-r7` into it (I do the merge), then run `npm install`.
2. Apply migrations `0005`, `0006`, `0007` to dev D1.
3. Deploy the long Remotion function, redeploy the **Studio** Remotion site, and redeploy the engine with `REMOTION_LONG_FUNCTION_NAME`.
4. **Mock:**
   - a 3-min Explainer and a 3-min story film: outline → Make all → cut
   - a season cut from a series
   - YouTube chapters
   - share the cut
5. **Live, when budget allows:**
   - a 3-min explainer (cheap)
   - a season cut (assembly only)
   - one 3-min story film on Good

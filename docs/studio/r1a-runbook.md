# Studio R1a runbook (dev)

How to set up, switch on, test and roll back the Studio engine on **dev**. Everything here is dev only: the `revamp-v1` branch, the dev D1 `creatvid-dev`, the dev engine Worker `creatvid-studio-engine-dev`. Prod (`main`, Supabase, Classic) is never touched.

Background: [r1a-engine-plan.md](r1a-engine-plan.md) (what was built), [environments.md](environments.md) (every variable), [provider-apis.md](provider-apis.md) (models and prices).

## 1. One-time setup

Do these once, in order. Each step is safe to repeat.

| # | What | Command or place |
|---|---|---|
| 1 | Dev D1 migrations (0004 = engine tables, 0005 = saved characters and series, R3; 0006 = editor and sharing, R4; 0007 = long videos, R7) | `npm run studio:db:migrate:dev` |
| 2 | Mock fixtures in R2 (5 small files) | See §1.1 |
| 3 | Engine secrets | See §1.2 |
| 4 | App env in `.env.local`, then restart `next dev` | `STUDIO_ENGINE_URL`, `STUDIO_ENGINE_TOKEN`, `STUDIO_LAB_EMAILS` (§1.3) |
| 5 | Remotion site for Studio (only for real assembly) | §1.4 |
| 6 | Provider credit | Atlas ≥ $10, Replicate ≥ $5. ElevenLabs uses the existing plan |

### 1.1 Fixtures (mock mode plays these)

```
mkdir -p ~/studio-fixtures && cd ~/studio-fixtures
ffmpeg -y -f lavfi -i "testsrc2=size=720x1280:rate=30:duration=10" -f lavfi -i "sine=frequency=220:duration=10" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac clip.mp4
ffmpeg -y -f lavfi -i "testsrc2=size=1080x1920" -frames:v 1 image.png
ffmpeg -y -f lavfi -i "sine=frequency=500:duration=6" voice.mp3
ffmpeg -y -f lavfi -i "sine=frequency=110:duration=40" music.mp3
ffmpeg -y -f lavfi -i "anoisesrc=d=3:a=0.1" sfx.mp3
for f in clip.mp4 image.png voice.mp3 music.mp3 sfx.mp3; do npx wrangler r2 object put creat-vid1/studio-fixtures/$f --file $f --remote; done
for f in clip.mp4 image.png voice.mp3 music.mp3 sfx.mp3; do curl -s -o /dev/null -w "%{http_code} $f\n" https://media.creatvid.com/studio-fixtures/$f; done   # all 200
```

`--remote` matters: without it wrangler writes to a local copy only.

### 1.2 Engine secrets

Each command asks for the value; paste it (nothing shows).

```
npx wrangler secret put ENGINE_TOKEN                   -c wrangler.studio-engine-dev.jsonc   # make one: openssl rand -hex 32
npx wrangler secret put ATLAS_API_KEY                  -c wrangler.studio-engine-dev.jsonc   # planner, Best/Better video, images
npx wrangler secret put REPLICATE_API_TOKEN            -c wrangler.studio-engine-dev.jsonc   # Good (Pruna)
npx wrangler secret put ELEVENLABS_API_KEY             -c wrangler.studio-engine-dev.jsonc   # voices, music, captions
npx wrangler secret put REMOTION_AWS_ACCESS_KEY_ID     -c wrangler.studio-engine-dev.jsonc   # same keys as Classic's Remotion
npx wrangler secret put REMOTION_AWS_SECRET_ACCESS_KEY -c wrangler.studio-engine-dev.jsonc
# optional, later: LOOPLING_API_KEY (cheaper route for Best and Better; off without it)
# stock footage (R2a), one or both; only used with STOCK_MODE:live (§2):
npx wrangler secret put PEXELS_API_KEY                 -c wrangler.studio-engine-dev.jsonc   # free key: pexels.com/api
npx wrangler secret put PIXABAY_API_KEY                -c wrangler.studio-engine-dev.jsonc   # free key: pixabay.com/api/docs
```

### 1.3 App env (`.env.local` on dev)

| Variable | Value |
|---|---|
| `STUDIO_ENGINE_URL` | The engine URL printed by its deploy (`https://creatvid-studio-engine-dev.<subdomain>.workers.dev`) |
| `STUDIO_ENGINE_TOKEN` | Same value as the `ENGINE_TOKEN` secret |
| `STUDIO_LAB_EMAILS` | Your email (comma-separated list). Opens `/lab`, the lab panel on Make pages, and every tier |

### 1.4 Remotion site (real assembly)

Same AWS account and render function as Classic; a **separate site**, so Classic's is untouched.

```
npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
npx remotion lambda sites ls --region us-east-1     # copy the creatvid-studio-dev Serve URL
```

Then put the Serve URL in `REMOTION_SERVE_URL` in `wrangler.studio-engine-dev.jsonc` (or pass it with `--var`, §2).

- Region `us-east-1` and function `remotion-render-4-0-448-mem3008mb-disk8192mb-240sec` are already in the config. The function's Remotion version must equal this branch's (`npx remotion versions`; 4.0.448 today). After a Remotion upgrade, deploy a new function with `npm run remotion:lambda:deploy-function -- --region us-east-1` and update the name.
- Re-run `sites create` after changing anything under `remotion/` (same site name updates it).
- **Never run `npm run remotion:lambda:deploy-site` from this branch.** It deploys to Classic's site name (`creat-vid`) and would replace prod's video template.
- **R2a changed `remotion/studio/`** (graphic templates, still camera moves, looping stock clips). Update only the Studio site, then redeploy the engine so it uses the same Serve URL:
  ```
  npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
  ```
  Never `--site-name creat-vid` (Classic's).

## 2. Deploy the engine

Every deploy needs the two build variables. Switches not passed with `--var` fall back to the config, where everything is mock and the cap is $10.

```
WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc \
  --var PROVIDER_MODE:live --var PLANNER_MODE:live --var ASSEMBLY_MODE:lambda \
  --var REMOTION_SERVE_URL:<creatvid-studio-dev serve url> --var PROVIDER_MAX_USD_PER_DAY:20
```

### Switches

| Variable | `mock` / default | live value | What it costs |
|---|---|---|---|
| `PLANNER_MODE` | Plans built in code ($0, weak) | `live`: `PLANNER_MODEL` on Atlas | ~$0.05–0.10 per plan |
| `PLANNER_MODEL` | `zai-org/glm-5.4` | `google/gemini-4-hydrogen` once Atlas enables it for the account | — |
| `PROVIDER_MODE` | Fixture clips, images and audio ($0) | `live`: Atlas, Replicate, ElevenLabs | Per clip, see §4 |
| `ASSEMBLY_MODE` | The first clip stands in for the final video | `lambda`: real assembly | A few cents of AWS per render |
| `PROVIDER_MAX_USD_PER_DAY` | 10 | Any number | Safety cap on live provider spend per UTC day (resets 05:30 IST). Mock jobs never count |
| `STOCK_MODE` | Every stock clip is the fixture `clip.mp4` ($0) | `live`: Pexels, then Pixabay (keys in §1.2). With no key every stock clip becomes an animated still | $0 (free APIs) |

Suggested ladder: all mock → `PLANNER_MODE:live` → add `PROVIDER_MODE:live` → add `ASSEMBLY_MODE:lambda` → add `STOCK_MODE:live`.

### Parallax cut-out model (R2a, D4)

The parallax camera move on a still needs a background-removal image model. Its id in `lib/providers/catalog.ts` (`IMAGE_ROLES.cutout`) starts with `to-confirm/` until you pick one. Until then:

- Mock runs make the cut-out from the fixture image ($0).
- Live runs skip the cut-out: a parallax still plays as a plain push-in, and no cut-out credits are held.

To turn it on, replace the `to-confirm/background-removal` id with the confirmed Replicate model id and its price, then redeploy the engine (§2). `cutoutReady()` then returns true and cut-outs are billed as images.

### Saved characters and series (R3)

- Migration `0005_r3_cast_series.sql` adds columns only (no table rebuilds): run `npm run studio:db:migrate:dev` before using the Characters tab or series.
- No new engine settings. Redeploy the engine (§2) so it has the character job, `POST /series/draft` and the `series memory` step. With `PLANNER_MODE` not `live`, the bible, episode summaries and bible updates are written in code ($0).
- No Remotion change in R3: the "Previously on" card is the existing title template.

### Long videos (R7)

- Migration `0007_r7_long.sql` adds two columns only (`studio_episodes.kind`, `studio_projects.outline`): run `npm run studio:db:migrate:dev` (it applies 0005, 0006 and 0007 if they are missing).
- **The long render function** (once; it doesn't touch Classic's function or site). Videos over 3 minutes render on a function with a 900 s timeout and a bigger disk:
  ```
  npx remotion lambda functions deploy --memory=3008 --disk=10240 --timeout=900 --region=us-east-1
  npx remotion lambda functions ls --region=us-east-1   # copy the new name (…-disk10240mb-900sec)
  ```
- **`REMOTION_LONG_FUNCTION_NAME`**: pass that name on every engine deploy (don't edit the wrangler config):
  ```
  WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc \
    --var PROVIDER_MODE:live --var PLANNER_MODE:live --var ASSEMBLY_MODE:lambda \
    --var REMOTION_SERVE_URL:<creatvid-studio-dev serve url> --var PROVIDER_MAX_USD_PER_DAY:20 \
    --var REMOTION_LONG_FUNCTION_NAME:<long function name>
  ```
  Without it, a cut over 3 minutes is refused before any credits are held ("Videos over 3 minutes need the long render function…"). Mock assembly doesn't need it.
- **Studio Remotion site**: R7 changed `remotion/studio/StudioEpisode.tsx` (music crossfades between chapters). Update the Studio site only (§1.4), never `creat-vid`:
  ```
  npx remotion lambda sites create remotion/index.tsx --site-name creatvid-studio-dev --region us-east-1
  ```
- **Spend cap for a live long test**: a 3-minute story film on Good is about 180 s of clips plus voices and music, more than the default cap allows in a day. Raise it for the test deploy only, for example `--var PROVIDER_MAX_USD_PER_DAY:60`, then deploy again with `20` afterwards. A 3-minute explainer (stills and graphics) and a season cut (assembly only) fit under 20.
- Long videos need the Pro plan or higher (lab accounts are exempt). Best isn't offered at long lengths.

## 3. Checks

### 3.1 Smoke (in your terminal; keys from the shell, never printed)

```
read -s ATLAS_API_KEY && export ATLAS_API_KEY        # paste, Enter; echo ${#ATLAS_API_KEY} should not be 0
node scripts/studio/provider-smoke.mjs --yes --only=llm        # planner model answers: → 200          (< $0.01)
node scripts/studio/provider-smoke.mjs --yes --only=planner    # fallback false, cost > 0             (~$0.10)
node scripts/studio/provider-smoke.mjs --yes --only=atlas,image,tasks   # video + image jobs finish  (~$0.35)
```

### 3.2 The app flow (dev, signed in with a Studio account)

| # | Do | Expect |
|---|---|---|
| 1 | Home → Create box → Generate | Opens `/make/<id>` and plans by itself |
| 2 | Read the plan | Real title, cast looks, shots, lines; no "Planner unavailable" note |
| 3 | Edit a line, Save | Button turns to **Update video**; only that clip's credits shown |
| 4 | Render | Stages tick: references → clips → voice → music → assembly |
| 5 | Result | Full length, narration audible, music under it, captions, overlays, end card, no black bars |
| 6 | Regenerate one clip | Confirm shows its credits; only that clip is made again |
| 7 | Pick another mood in Music, **Put together again** | Only voice, music and assembly run |
| 8 | Music pill off on a new video | Plan has "No music"; video has none |
| 9 | Download, Schedule | Downloads the mp4; Schedule opens with the video selected |
| 10 | Library | The video shows in the Studio row |
| 11 | Too few credits | "This needs N credits" message, nothing charged |
| 12 | Best on a Creator account (not a lab email) | Refused: "Best … needs the Pro plan or higher" |
| 13 | `/lab` | One idea planned on every ticked tier, side by side; open each to render |

### 3.2b Saved characters and series (R3, mock is enough)

| # | Do | Expect |
|---|---|---|
| 1 | Library → Characters → New character (described look + a voice) | Price shown first; card shows "Making…", then a face and a voice with a play button |
| 2 | Same with 1-4 photos | Needs the consent box; the face matches the photos |
| 3 | Home → Cast pill → pick the character → Generate | Plan's cast has the character with its name and look; no new headshot is made for it |
| 4 | Make a second video with the same character | Library card says "Used in 2 videos" |
| 5 | Finished video → **Save character** on a cast member | Shows in the Characters tab |
| 6 | Finished video → **Make it a series** | Sheet with title, length, cast, bible draft, release plan; Make it a series opens `/series/<id>` with episode 1 |
| 7 | `/series/<id>` → **Write episode 2** | Make page plans it; the plan picks up from episode 1's ending, same cast and voices |
| 8 | Turn on "Previously on…", write episode 3 | The video starts with a 3 s "Previously on <series>" card |
| 9 | After episode 2 is ready | Its summary shows on the Episodes tab; Bible tab version went up, plot so far has "Episode 2: …" |
| 10 | **Schedule** on a ready episode | Composer opens at the next release slot, in the series' time zone, with its platforms picked (if connected) |

### 3.2c Long videos (R7, mock first)

| # | Do | Expect |
|---|---|---|
| 1 | Home · Explainer · Length **3–10 min** · 3 minutes · Good · Generate | The long video page writes an outline: 3 chapters, 45-150 s each, adding up to 3 minutes; each chapter is planned in turn |
| 2 | Edit a chapter's summary, **Save outline** | Only that chapter is planned again; the others keep their plans |
| 3 | **Make all** | Price and balance shown first; chapter 1 is made alone, then 2 at a time; then the chapters are joined into one video |
| 4 | The finished video | One end card; a chapter card at each chapter's start; music crosses between chapters; YouTube chapters list starts at 0:00 |
| 5 | Open a chapter, change it, **Update video**, then **Back to the long video** | **Put together again** shows its price; it joins the new chapter in, and the old file stays until the new one is ready |
| 6 | Home · Long film · 3 minutes · Good | Same flow; the cast keeps its look and voice in every chapter |
| 7 | A series with 2+ ready episodes → **Make the season cut** | One video of the episodes in order, cards say "Episode N"; charged at the assembly rate only |
| 8 | Share the cut, open the watch link signed out | Plays the whole video; a chapter can't be shared on its own |
| 9 | Library, Schedule | The cut shows as the project's video; chapters are not listed |
| 10 | An account below Pro | The 3–10 min length is locked with "Pro plan or higher" |

### 3.3 The 5 test prompts

| # | Where, settings | Prompt | Check |
|---|---|---|---|
| 1 | Home · Idea · Drama · 30s · 9:16 | A night-shift nurse realizes the patient she's been talking to all week died in 2009. | Strong hook, named cast, lines plus narration, end card |
| 2 | Home · Script · 15s | `0-5 sec: Mia (whispering): Did you hear that?` / `5-10 sec: Leo: It's just the wind.` / `10-15 sec: Narrator: It wasn't the wind.` | Lines word for word, beats 5+5+5, Narrator as voiceover. Try **Check** and **Fix it** first |
| 3 | Home · Idea · Narrated · 30s · Good | What if the moon disappeared for one night? | Narration-led, no cast needed |
| 4 | Home · Idea · Clip · 15s · Good | A golden retriever in a superhero cape rescues a kitten from a tree at sunset | Pruna clips, music, captions |
| 5 | `/lab` · Script · 15s · Best only · a face photo in the box | `0-7 sec: Mia: You're late again.` / `7-15 sec: Mia (smiling): I saved you the last slice.` | Face matches the photo in both clips; same voice; lip-sync |

## 4. Costs (live)

| Item | Price |
|---|---|
| Good clip (Pruna 768p, Replicate) | $0.025 per second (+ $0.005 per reference image) |
| Better clip (MAGI-2 1080p, Atlas) | $0.08 per second |
| Best clip (Seedance 2.5 Flash 720p, Atlas) | $0.169 per second |
| Images (Atlas) | FLUX.2 Pro / Pro Edit $0.03, Nano Banana 2 Edit $0.08 |
| Plan (GLM 5.4) | ~$0.05–0.10 |
| Audio (ElevenLabs) | From the plan's quota; estimates in `lib/audio/elevenlabs.ts` |

A 15 s Good video is about $0.70, a 15 s Best video about $3.

## 5. Troubleshooting (seen on 2026-12-06)

| Message | Cause | Fix |
|---|---|---|
| `CopyError: Could not download provider output (HTTP 404)` in mock | Fixtures missing (uploaded without `--remote`) | §1.1 |
| Plan note `Planner unavailable … HTTP 400` | The planner model refused the call. Gemini 4 Hydrogen does this on our Atlas account | Keep `PLANNER_MODEL` on GLM 5.4; check with `--only=llm` |
| Smoke prints only "Done." | `ATLAS_API_KEY` not set in that shell | `read -s … && export …` in the same terminal |
| `No narrator voice: the ElevenLabs voice list is empty` | Voice catalog missing at `assets/voice-previews/elevenlabs/catalog.json` in creat-vid1 | Re-run `scripts/generate-elevenlabs-voice-previews.mjs` and upload |
| `Daily provider spend cap ($N) reached` | Live spend today hit `PROVIDER_MAX_USD_PER_DAY` | Raise it with `--var`, or wait for 00:00 UTC |
| `not authorized to perform: lambda:InvokeFunction on … function:creatvid-studio-dev` | `REMOTION_FUNCTION_NAME` was the site name | Use the `remotion-render-…` function name (§1.4) |
| Final video is 10 s / one clip | `ASSEMBLY_MODE` is mock | Deploy with `--var ASSEMBLY_MODE:lambda` |
| No music | Music off, or no mood | Pick a mood on the Make page, **Put together again** |
| "Video making isn't switched on here yet." | App env missing | §1.3, restart `next dev` |
| Plan note `Clip N is an animated still: stock footage isn't set up on the engine.` | `STOCK_MODE` is not `live`, or no stock key | §1.2 keys, deploy with `--var STOCK_MODE:live` |
| Plan note `Clip N is an animated still: no stock clip matched "…"` | Pexels and Pixabay found nothing in the right shape | Change the clip's search on the Make page, or switch it to another type |
| Graphics or still moves look wrong in the final video | The Studio Remotion site is older than the branch | Re-run `sites create … --site-name creatvid-studio-dev` (§1.4) |

## 6. Roll back

- **Spending stops at once:** deploy with no `--var` flags. Everything goes back to mock, and the cap to $10.
  ```
  WRANGLER_BUILD_PLATFORM=node WRANGLER_BUILD_CONDITIONS=workerd npx wrangler deploy -c wrangler.studio-engine-dev.jsonc
  ```
- **Earlier engine version:** `npx wrangler deployments list -c wrangler.studio-engine-dev.jsonc`, then `npx wrangler rollback <version-id> -c wrangler.studio-engine-dev.jsonc`.
- **Hide Studio video making in the app:** remove `STUDIO_ENGINE_URL` from `.env.local` and restart. Create then says it isn't switched on.
- Renders that fail refund their credits by themselves; nothing to clean up by hand.

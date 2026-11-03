# Launch test guide: post-deploy checks, showcase prompts, queue tests

Companion to `docs/prod-release-runbook.md`. Use an allowlisted prod account
(`VIDEO_PIPELINE_V2_USER_IDS` / `VIDEO_AI_MODES_USER_IDS`).

## 1. Right after the deploy

| Where | Check |
|---|---|
| Cloudflare → Workers & Pages → `creatvid` → Deployments | The `main` build succeeded and is the active version |
| Browser: `https://creatvid.com` → View source | Canonicals are `https://creatvid.com/...` and the Supabase URL is the prod project |
| Dashboard (allowlisted account) | Create tabs show **AI Film** and **AI Clip**; Faceless shows Genre, 20 styles with thumbnails, Auto length |
| Prod SQL editor | Runbook Step 2a query: every migration `true` (run it now if you merged before running migrations) |
| Terminal (after `set -a; source .env.prod; set +a`) | `curl -s "$VIDEO_WORKFLOW_URL/health"` → `{"ok":true}`; `curl -s -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" "$VIDEO_WORKFLOW_URL/capacity"` → `"mode":"shadow"` |
| Cloudflare → `creatvid-video-executor` and `creatvid-video-workflow` → Deployments | Both show today's version |
| Terminal | `npm run credits-scheduler:deploy` if not done yet |

For every test video below, also check after it finishes:
- the credit charge shown in the confirm dialog matches the deduction;
- on the row (SQL): `pipeline_version = 2`, `provider_cost_usd` is set, `status = 'completed'`;
- Projects → Download saves the file.

```sql
select id, generator_family, video_type, status, credit_cost, provider_cost_usd,
       duration_seconds, video_duration_secs, error_message
from video_generations order by created_at desc limit 10;
```

## 2. Showcase prompts (reusable for samples and the landing page)

Each one tests a mode and is written to produce a strong, shareable result.
Settings use the exact labels in the app. Prices are the confirm-dialog
amounts for v2 (30 s; 60 s = ×2, 90 s = ×3).

### Faceless: Animated AI Scenes (Full AI)

**F1. Mystery, Cinematic, Ultra, 60 s, Spotlight captions, AI-composed music, scene sound on**
> In 1900, three lighthouse keepers vanished from the Flannan Isles without a trace. Tell what the relief crew found when they landed: an unlocked door, a meal left untouched, a toppled chair, two oilskin coats missing and the clocks stopped. Walk through the final logbook entries and the storm no one on the mainland ever saw. End on the one question that has never been answered: why did the third man leave his coat behind?

Tests: genre hook, recurring-subject continuity (keepers), Ultra 1080p clips, ambient scene sound under narration.

**F2. Bedtime / Fables, 3D Animated, High, 30 s, Word reveal captions, Library music**
> Lumi is a tiny firefly who is afraid of the dark, so she hides inside a dandelion every night. One stormy evening a lost baby rabbit can't find its way home, and Lumi is the only light in the whole meadow. She flies out, glowing brighter with every brave beat of her wings, and leads the rabbit home. From then on, Lumi knows her light is meant to be shared.

Tests: same character in every scene (sheet), gentle pacing, free library music.

### Faceless: Moving images

**F3. History, Oil Painting, High, 60 s, Cinematic captions**
> On January 15, 1919, a giant tank of molasses burst in Boston's North End. A wave of syrup up to 25 feet high rolled through the streets at about 35 miles per hour, sweeping away wagons, buildings and people, and killing 21. Tell the story of that warm winter day, the rescuers wading through waist-deep molasses, and why people say the harbor smelled sweet for decades afterward.

**F4. Sci-fi, Retro VHS, Ultra, 60 s, Retro 3D captions**
> In 2097, a delivery drone named Unit 7 makes ten thousand drops a day across a flooded megacity. One night it receives a package addressed to a building that was demolished forty years ago. Unit 7 should return it. Instead, it follows the address into the old city underwater, and finds someone still waiting.

### Faceless: Stock (Script mode on, paste as written)

**F5. Motivation, Auto genre, 30 s, Bold box captions, Library music**
> You don't need more motivation. You need a smaller first step. Not "get fit": put your shoes by the door. Not "write a book": write one sentence. Not "start a business": send one email. Motivation shows up after you move, not before. So pick the smallest version of the thing you've been avoiding, and do it in the next five minutes.

Tests: script mode is spoken word for word, stock clips chain without slow motion.

### Gameplay

**G1. Minecraft, Drama / Reddit story, 60 s, Hormozi captions**
> My grandma left me $20,000 and a note that said "for your first home, not anyone's wedding." Six months later my sister announced her wedding and asked me to "lend" her the money for the venue. When I said no, my mom called me selfish in the family group chat. Then my sister posted that I'd ruined her big day. Last night my grandma's best friend sent me a photo of a second note she had kept. It was addressed to my sister.

### UGC

**U1. Presenter Bea, CreatVid voice (Pruna), English (US), 30 s, captions Spotlight**
> Three settings on your phone are quietly draining your battery. Number one: background app refresh. Most apps don't need it, so switch it off for everything except messages. Number two: always-on location. Change it to "while using". Number three: screen brightness on auto-max. Turn on adaptive brightness instead. Do these three today and you'll get hours back tomorrow. Follow for one more tip.

**U2. Same presenter, CreatVid voice, Spanish (or Hindi), 30 s**
> Write the same script in that language. Tests native-language CreatVid voice and lip sync.

### 3D Character

**C1. Format: Talking to camera, High, 30 s**
Character: *Fernando, a grumpy potted fern with a tiny mustache and reading glasses.*
> Listen. I am a fern. I have survived since the dinosaurs. And yet you water me every single day like I'm a goldfish. Stop it. Once a week. Bright light, but not the windowsill, I'm not a lizard. And if you could stop playing heavy metal at 7 a.m., that would be fantastic. Thank you. I'll be in the corner. Thriving. No thanks to you.

**C2. Format: Story, 3D Animated, Narrates the story, Cinematic camera, High, 60 s**
- Main character: *Pip, a tiny clockwork mouse with brass ears and a red knitted scarf.*
- Supporting character: *Marlow, an old barn owl with round spectacles.*
- World: *a snowy clocktower town on New Year's Eve, warm windows glowing.*
> The great clock in the town tower has frozen, and if it doesn't strike midnight, the New Year will never come. Pip, the smallest mouse in town, climbs the icy tower with Marlow's lantern to light the way. Gear by gear, he squeezes into the heart of the clock, finds the frozen spring, and warms it with his scarf. At the last second the bells ring out over the snowy town.

Tests: camera motion, only Pip speaks, no second voice, lips match narration.

### AI Film

**A1. No references, Dialogue + Natural, High, 30 s, English**
> Two astronauts on the Moon find an old red payphone standing alone in a crater, and it's ringing. Commander Ade wants to answer it; engineer Rosa begs her not to. Ade lifts the receiver, listens, and slowly turns to Rosa: "It's for you."

**A2. With references (1 character photo + 1 place photo), Ultra, 60 s, captions on**
> [Character] returns to [place] after ten years away. Every shop is shuttered except one, where an old friend is still waiting with two cups of tea. They argue about why [character] left, laugh about the night the river flooded, and end the film walking into the rain together.

Tests: references match, 1080p, captions follow the lines.

**A3. Make next episode** on A2:
> The next morning, they find a letter under the teashop door that neither of them wrote.

**A4. Sound: Effects only, High, 30 s**
> A blue whale glides through a flooded cathedral. Shafts of light fall through stained glass onto drifting jellyfish, and its long song echoes off the stone arches. No people, no dialogue.

**A5. Count test, Dialogue, High, 30 s**
> 10 skeletons in tuxedos dance in a foggy graveyard under a full moon. The tallest one stops the music and shouts, "Who invited the vampire?" and all ten turn to stare at the gate.

**A6. Dialogue language Tamil, High, 30 s**
> At a rain-soaked roadside tea stall in Chennai, a grandmother teaches her granddaughter to pour tea from a height without spilling a drop. The girl spills everything; the grandmother laughs and says she spilled more on her first day.

### AI Clip

| # | Model | Settings | Prompt |
|---|---|---|---|
| K1 | Seedance 2.0 | 720p, 8 s, 9:16 | Slow dolly through a rain-soaked neon night market. Steam rises from food stalls, lanterns reflect in puddles, a ginger cat watches from a stool. Cinematic, shallow depth of field. |
| K2 | Kling 4.0 | 1080p, 5 s, start frame = a portrait photo | The person in the photo turns toward the camera, smiles, and the wind lifts their hair as golden-hour light sweeps across their face. |
| K3 | Wan 3 | 1080p, 5 s | Macro shot: a single drop of blue ink falls into clear water and blooms into a swirling galaxy of stars. |
| K4 | Grok Imagine | 720p, 6 s | A golden retriever in a tiny astronaut suit floats inside a space station, trying to catch a drifting tennis ball. |
| K5 | P-Video 2 | 1080p, 10 s | FPV drone flight through a red-rock canyon at sunrise, skimming the river and bursting out over a waterfall. |
| K6 | Seedance 2.0 Fast | 480p, 4 s | Cheapest smoke test: ocean waves crashing on black sand at dusk. |
| K7 | Kling 4.0 | 720p, **2 s** with start frame | Any short motion. Expect: made at 3 s, trimmed to exactly 2.0 s. |

### Failure / refund check

Faceless, any mode: a prompt the provider's safety filter rejects (an explicit
violent request). Expect: the video fails with a plain-language message and
the credits return. Use one test only.

## 3. Testing the capacity queue

New videos only (created after the workflow deploy). Prod ships in **shadow**:
nothing waits, it only measures.

### Where to look

| Place | What it shows |
|---|---|
| `curl -s -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" "$VIDEO_WORKFLOW_URL/capacity"` | Per gate (voice, transcription, media, render): `limit`, `inflightUnits`, `waiting`, `granted`, `released`, `wouldWait`, `avgHoldMs`, `avgWaitMs`, `expired` |
| Cloudflare → `creatvid-video-workflow` → Logs (Observability), search `video_capacity` | `video_capacity_acquire` / `release` (`heldMs`) / `would_wait` (shadow) / `queued` (on) / `fail_open` |
| Dashboard Home "In progress" and Projects tiles | Queue line and "Queued · #N" badge (on mode only) |
| Prod SQL editor | `select id, status, current_step, queue_state, queued_at from video_generations where status = 'running';` |

### Test A: shadow (now, no risk)

1. Run `/capacity` and note the counts.
2. Make one Faceless video (F2) and one AI Film (A1).
3. Run `/capacity` again:
   - voice `granted` and `released` each +2 or more (narration, music);
   - transcription +1 or more; media several; render +1 per video;
   - `inflightUnits` back to 0 when both finish; `expired` 0;
   - `avgHoldMs` voice roughly 10,000-60,000.
4. Logs show `video_capacity_acquire` / `video_capacity_release` pairs; no `video_capacity_fail_open`.

### Test B: force a queue (quiet hour, ~15 min)

1. In `wrangler.video-workflow.jsonc` set `"VIDEO_CAPACITY_MODE": "on"` and
   `"VIDEO_CAPACITY_VOICE_UNITS": "2"` (room for one Eleven v3 call at a time).
   Run `npm run video-workflow:deploy`.
2. Within ~10 seconds, start **3 Faceless videos** (e.g. F2 three times, AI-composed music on).
3. Check while they run:
   - [ ] Home: the Voice step shows a clock and "CreatVid is busy right now. Your video is #2 in line for a voice slot · starts in …".
   - [ ] Projects: tiles read "Queued · #1" / "Queued · #2".
   - [ ] `/capacity`: voice `waiting` 1-2, `inflightUnits` 2 (never more).
   - [ ] SQL: waiting rows have `queue_state` and `queued_at`; working rows have both null.
   - [ ] Logs: `video_capacity_queued`, later `video_capacity_acquire` for the same video.
   - [ ] All three complete; afterwards `/capacity` shows `avgWaitMs`.
4. **Priority (optional):** keep the tiny pool, start one video from a Starter account, then one from a Pro (or higher) account while the first is still in line behind a third video. The Pro video gets the next voice slot.
5. **Per-user cap (optional):** set voice units back to `10`, mode `on`. From a Starter account, start 2 Faceless videos at once: the second briefly shows "Queued" at Voice (Starter = 1 voice call at a time) while another user's video is not blocked.
6. **Render gate (optional):** temporarily set `"VIDEO_CAPACITY_RENDER_UNITS": "10"` (one render at a time) and finish two videos together: the second waits "in line for a render slot".
7. **Restore** `"VIDEO_CAPACITY_MODE": "shadow"`, `"VIDEO_CAPACITY_VOICE_UNITS": "10"`, `"VIDEO_CAPACITY_RENDER_UNITS": "800"` and run `npm run video-workflow:deploy`.

### Test C: switch off (rollback drill, optional)

Set `"VIDEO_CAPACITY_MODE": "off"`, redeploy: videos run with no `-slot` steps and `/capacity`
counts stop changing. Restore `shadow`.

### Test D: 60-minute limit (optional, takes over an hour)

With mode `on` and voice units `1`, start several Faceless videos and keep the pool busy. A
video still waiting after 60 minutes fails with "…waited more than 60 minutes in the queue…
(code: queue_timeout)" and its credits return. The credit scheduler backstop handles any
wait older than 70 minutes whose workflow died.

### When to switch to "on" for real

After 1-2 days of shadow: `video_capacity_fail_open` ≈ 0, `expired` ≈ 0, and `wouldWait`
shows how often users would have queued. Then set `"VIDEO_CAPACITY_MODE": "on"` and redeploy
the workflow.

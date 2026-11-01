# Video pipeline v2: rollout runbook

Quality pipeline, built in phases. Done: Phase 1 (foundation + Remotion polish),
Phase 2 (natural duration), Phase 3 (UGC/3D single take), Phase 4 (Full AI on
Pro), Phase 5 (continuity), Phase 6 (genres, styles, scripts) and Phase 8
(credits, music choice, copy). Phase 7 (AI Clip) is out of scope for now. Everything is behind a per-row `pipeline_version`; v1 output is unchanged.

## Phase 1: what changed (v2 rows only)
- **Paired transitions** (`lib/remotion/presentations.ts`): outgoing and incoming
  scenes move from one shared progress value, centred on the cut. The edit list
  decides *where* (intra-beat shot cuts stay hard cuts); the preset decides *how*.
- **Auto transition** (default) per mode: moving → Whip Slide, full AI → Dreamy
  Zoom, stock → Cinematic Wipe, gameplay → Flash Zoom, UGC → Cross Zoom,
  3D → Ripple Warp. Users can pick any preset or "No transition" in every mode.
- **Frame rate per mode:** 24fps for Full AI / UGC / 3D (Pruna clips are 24fps,
  so no judder), 30fps for Moving / Stock / Gameplay.
- **Retention layer:** hook title card (first ~2.2s, faceless modes, toggle),
  emphasis punch-ins and keyword-highlighted captions from the production plan's
  `beats[].emphasis`, music fade in/out.
- **Sharper output:** gentler still zoom (max 1.10), Lambda `jpegQuality 95`,
  `crf 17`, `x264Preset medium`, `colorSpace bt709`.
- **Cost measurement:** every completed generation stores `provider_cost_usd`
  and sends a `video_generation_cost` PostHog event (`lib/billing/provider-prices.ts`).

Not visible yet: UGC is a single clip and 3D clips carry their own audio, so
they have no transition points until Phase 3 (single take + separate audio).

## Phase 2: natural duration (v2 rows only)
- **The narration sets the length.** 30/60/90 is a target. The finished video
  ends 0.8s after the last spoken word (trailing silence is dropped), anywhere
  inside target ± 7s. The voice, scenes and captions are never sped up or
  slowed down. Credits stay on the selected tier (`duration_seconds`); the
  real length is stored in `video_duration_secs`.
- **Script:** aims at the target but accepts ±6s of speech, ends on a real final
  line, and drops the "non-negotiable runtime" rule (`naturalDuration`). UGC/3D
  keep their per-scene budgets until Phase 3.
- **Narration check** (`reconcileNarrationNaturally`): text inside the window is
  left alone. Otherwise there is one rewrite toward the target, then one
  speed-controlled retake if it is still too long. A short result is accepted;
  a long one is accepted up to 3s past the cap and fails beyond that.
- **Visuals, all modes, no slow-motion:** clips play at 1×. A slightly short clip
  plays at no less than 0.9×, then holds its last frame (rare fallback).
  - Full AI: clips sized to each scene window. Scenes longer than the model's
    10s become 2+ shots (new camera angle, hard cut).
  - Stock: a short clip is followed by up to two more clips.
  - Gameplay: clips of the same game are chained, with a transition at each join, instead of looping.
  - UGC/3D: rendered for their clips' real length.
  - Shot editing tolerates the full window.
  - Music is scored for the natural length plus its fade.
- **Auto length** (default for v2 users, all six modes): on Generate the brief
  is sized. An explicit length like "45 seconds" is used as written, a pasted
  narration is sized by word count, otherwise one small model call decides
  (fallback 60s). A confirm dialog shows the length and credits before
  anything is charged. Stored as `duration_mode = 'auto'`.

## Phase 3: UGC + 3D single take (v2 rows only)
- **One `prunaai/p-video-2-pro-avatar` take for the whole narration** (768p;
  Ultra 1080p, with prompt upsampling and moderation on). No per-scene clips,
  no 5–10s regenerations, no speech rewrites to fit slots.
  - UGC uses the creator preset image.
  - 3D generates one character image, framed with room for closer crops.
- **Voice engine:**
  - *CreatVid voice* (default where supported): the model speaks the script
    itself in Pruna's 30 voices and 10 languages, so lip sync is generated with
    the speech. No ElevenLabs TTS, and no voiceover credit line.
  - *ElevenLabs voice*: natural (not fitted) narration drives the take.
  - Languages Pruna lacks fall back to ElevenLabs automatically.
- **Render:** the take is transcribed (Scribe on the MP4). The renderer then
  cuts it into 2.8–6.5s camera shots at sentence ends and pauses, cycling crops
  of 1.0/1.14/1.26 around the face. All shots play the same clip continuously
  (`continuousTake`), with the take's own audio as the voice track. That's why
  transitions and emphasis punch-ins now work on presenters.
- **Retries:** a Pruna-voiced take can only be retried while the account is on v2.

## Phase 4: Full AI on p-video-2-pro (v2 rows only)
- **Clips:** `prunaai/p-video-2-pro`, 768p, `mode: cost`, `prompt_upsampler: turbo`
  (`VIDEO_PRO_PROMPT_UPSAMPLER=max` to test), safety filter on, stable seeds.
  Clips are 5–15s sized to each scene window (shorter windows trim a 5s clip;
  longer ones split into extra camera angles).
- **Ultra:** each clip is upscaled with `prunaai/p-video-upscale` to 1080p
  (per clip, under its 1,200-frame cap) and stored as a separate R2 object.
- **AI scene sound:** each clip's generated ambient sound (prompted as "no speech,
  no music") plays at about −17 dB under the narration (form toggle, column
  `scene_sound`). These clips are not treated as speech, so transitions still overlap them.

## Phase 5: continuity (v2 Moving / Full AI)
- **Character sheet:** the input analysis records the story's recurring subject
  (`recurring_subject`). If there is one, one FLUX 2 Max character sheet (front +
  three-quarter view, plain background) becomes the visual anchor. It is never
  reused as scene 1. No recurring subject means no sheet and no extra cost.
- **Scene images** are conditioned on the sheet:
  - Default: on the chosen FLUX 2 tier via `input_images` (max 8; Replicate
    schema checked 2026-11-01).
  - `VIDEO_FLUX2_REFERENCE_PARAM=off` routes the references to Flux 3 instead.
- **Full AI clips** showing the subject use `prunaai/p-video-2-pro-reference`
  (768p, cost mode): the scene image opens the clip and the sheet carries
  identity. The next scene's image closes the clip when the shot plan connects
  the two shots (plain Pro clips get that closing frame too). Reference images
  cost $0.005 each and are included in `provider_cost_usd`.
- Identity review: set `VIDEO_VISUAL_QA_ENABLED=true` with
  `VIDEO_QA_PRE_RENDER_MODE=shadow` to record identity checks without blocking.

## Phase 6: genres, styles, script quality (v2 Moving / Full AI)
- **Genre picker**, before the style grid (Auto by default, free). 13 genres,
  each a preset that sets:
  - the hook, beat structure, ending and rules in the script prompt
  - voice delivery when delivery is on Auto
  - the transition when transitions are on Auto
  - the colour grade
  - which styles are marked "Suggested"

  Auto takes the genre the input analysis detects; it is stored in `resolved_genre`.
- **10 new visual styles** (20 total): 3D Animated, Watercolor, Comic Book, Dark
  Fantasy, Documentary, Film Noir, Paper Cutout, Oil Painting, Pencil Sketch,
  Retro VHS. The "documentary", "vhs" and "watercolor storybook" aliases now
  point to the new styles.
- **Scripts:**
  - The script writer and shot planner reason at `low` (override with
    `OPENAI_VIDEO_SCRIPT_REASONING` / `OPENAI_SHOT_PLANNER_REASONING`).
  - A hook check scores the opening and rewrites only scene 1 when it scores
    under 7/10. The rewrite must stay within ±15% length; otherwise, or if the
    call fails, the original opening is kept.
  - v1 scripts are unchanged (no genre, no reasoning, no hook check).

## Phase 8: credits, music choice, copy
- **v2 rate card** (`CREDIT_RATE_VERSION_V2 = "2026-11-01-v2"`, stored on each
  charge). 30s totals with every option on:

  | Mode | High | Ultra |
  |---|---|---|
  | Full AI | 550 | 950 |
  | UGC | 600 | 900 |
  | 3D | 650 | 975 |

  60s and 90s are 2× and 3× those totals. Moving, stock and gameplay keep the
  v1 rates, and v1 rows keep the v1 rate card unchanged.
- **Music source** (v2, music picker): "AI-composed" (charged, the default) or
  "Library track". A library track is played as-is: no ElevenLabs call, no
  music credit line, and $0 in provider cost.
- **Margins:** `npm run billing:margin` covers the v2 modes. At Starter yearly,
  the lowest credit value, with 60s videos and every option on, the v2 baseline
  margin is about 58-62%. Tests require it to stay above 50% at every length
  and positive under stress.
- **Copy:** credit line details and the quality cards name the v2 models
  (768p HD / 1080p) for v2 users.
- **Public SEO/compare pages** still describe v1 (720p/1080p and v1 credit
  costs) because v1 is what every customer gets. Update them when
  `VIDEO_PIPELINE_V2=on`: `app/components/seo/content/avatar.ts` and
  `talking-character.ts` (quality hints and the `COST_60` figures).

## Plan deviations, resolved (2026-11-01)
- Transition sounds duck about −5 dB when they overlap a spoken word.
- Genre film grain: animated procedural SVG noise (no asset to host). Horror
  0.4, mystery 0.3, history 0.25, sci-fi 0.15, bedtime/travel 0.1.
- The music picker marks tracks that fit the chosen genre as "Suggested" and
  lists them first.
- Narration that opens on more than 0.6s of silence starts 0.3s before the first
  word (`voiceTrimBeforeFrames`; skipped for shot-edited and presenter videos).
- CreatVid-voice takes estimate their spoken length first and rewrite the
  script once if it would overshoot target + 7s (never on a resumed take).
- Failed generations also record `provider_cost_usd` (a lower bound, PostHog
  `status: failed`), so margins include failures.
- **Model schema check (2026-11-01):**
  - **Script:** OpenAI rejects a custom `temperature` while reasoning is on.
    `textRequestOptions` now drops it whenever reasoning is not `none`. This
    fixed the v2 script 400 error.
  - **Pro / Pro Reference:** Pruna's docs list `mode: "cost"`, but Replicate's
    readme shows only speed/quality (Pro) or speed/cost (Reference).
    - A 422 that names `mode` retries once in `speed`.
    - Such a clip is stored as `providerMode: "speed"` and priced at the
      speed rate ($0.035/s at 768p).
  - **Verified:**
    - Pro Avatar: voice/language enums, 768p/1080p, prompt_upsampling.
    - Upscale: 1080p, at most 1,200 frames, so clips of up to 15s are safe.
    - Flux 3: `images`, `2k`.
    - FLUX 2: `input_images`, "N MP".
- **Kept by design:**
  - A slightly short clip slows to no less than 0.9× and then holds its last
    frame, instead of failing a paid video.
  - Long Full AI scenes get a second camera angle rather than last-frame stitching.

## 3D Character: Story format (v2, 2026-11-01)
3D now has two formats, chosen under **Video type** in the form:
- **Story** (default): an animated short with scenes, camera motion and a cast.
- **Talking to camera**: today's single Pro Avatar take, unchanged.

Rows carry `character_format` ('story' | 'talking'; NULL on v1),
`story_settings` (the inputs) and `story_plan` (the shot plan and character
sheets). Migration: `20261101160000_character_story.sql`.

**Story pipeline (both orchestrators):**
1. Script: written like a Full AI story. The cast and world join a written
   brief; a pasted script is spoken exactly as written.
2. ElevenLabs narration and STT, as in Full AI. Story uses ElevenLabs voices
   only, because every shot shares one voice track.
3. `prepare-story-plan` (`lib/character-story/prepare.ts`):
   - The shot planner (one model call; a deterministic plan if it fails)
     marks each scene as speaking or action, and picks the cast on screen,
     the camera move, the keyframe prompt and the motion prompt.
   - Then one FLUX 2 Max sheet per character (up to 3), each with its own job key.
4. One keyframe per scene: FLUX 2 Pro (High) or Max (Ultra), with the sheets
   of the characters on screen as `input_images`. The safety-flag fallback
   chain applies.
5. Clips: all on `p-video-2-pro-reference` (768p, cost mode, sheets as references).
   - Speaking scenes are cut into parts of at most 15s.
   - Each speaking part gets its exact slice of the narration MP3, cut on
     frame boundaries (`lib/audio/mp3-slice.ts`), as `audio` + `keep_audio`,
     so the lips match the voice track at that moment.
   - Action scenes keep their ambient sound.
   - Ultra upscales each clip.
6. Render (transcript timing):
   - The narration is never trimmed, so render time = narration time.
   - Speaking clips play muted at exactly 1×. Through a transition lead-in
     they hold their first frame (`videoLeadFrames`), then play from their
     window start.
   - Captions use the narration transcript.

**Enhancement after the first live test (2026-11-01):** fixes for a second voice
under the narration and weak lip sync.
- **Speaking shots now run on Pro Avatar.** It animates the scene keyframe to
  the exact narration slice, so the clip is exactly as long as the line, and
  Ultra renders 1080p natively. `VIDEO_STORY_SPEAKING_MODEL=reference`
  switches back to Pro Reference + keep_audio.
- **Speaking shots show only the main character**, as a close-up facing the
  camera (enforced in the planner, the plan repair and the fallback plan).
- **Action shots: nobody talks.** Mouths stay closed apart from reactions.
- **Action-clip audio is speech-checked** (ElevenLabs STT, about $0.0001 per
  clip). A clip with any voice is muted; clean ambience plays at 14%.
- **Speaking scenes under 2s are shown as action.**
- Extra cost: about $0.15–0.25 per 30s (avatar $0.04/s vs reference $0.025/s).

**Credits:** same tier totals as the single take (30s: 650 High / 975 Ultra).
Estimated provider cost for 30s High is about $1.5–2.0 (sheets, keyframes,
about 30s of Pro Reference plus references, TTS/STT), so margin stays around 65%.

**Known limits (v1 of Story):**
- Only the main character speaks. Supporting characters appear and react;
  multi-voice dialogue is a follow-up.
- MP3 slices can sit about 30ms early (encoder priming). The mouth then
  leads the sound slightly, which is below what viewers notice.
- A speaking clip shorter than its window holds its last frame rather than
  slowing down.

**Retry from history** keeps the Story format and inputs; the shot plan is made fresh.

## Captions v2 (phase 2 branch, v2 rows only)
Every v2 video type (Faceless, Gameplay, UGC, 3D) uses the new caption look.
v1 rows and the v1 picker are unchanged: the v1 render test stays byte-identical.

**Look and position:**
- Bottom placement sits at 83% (v1: 76%).
- Styles keep their own colours, boxes and layers; v2 no longer flattens them.

**Spoken-word highlight** (`caption_settings.highlightMode`; picker labels Off / Text / Box):
- `off`: no highlight. Every word stays in the text colour, key-word emphasis included.
- `color` ("Text"), the default: the word eases into the highlight colour and scales up slightly.
- `background` ("Box"): a box fades in behind the word.
- Picker rows:
  - Text: "Spoken word color" (`highlightColor`).
  - Box: "Box color" (`boxColor`) plus "Spoken word color" for the word inside
    the box (`auto` = readable contrast).
  - Always: "All words color" (`textColor`, `auto` = the style's own). There is
    no hidden "More".
- Settings saved before `boxColor` existed used the highlight swatch for the box.

**Opening title card retired (2026-11-02):** `hookText` is always null, and new
rows store `hook_overlay = false`. The form toggle is removed. The
`HookOverlay` component stays in the composition but is never fed.
- `highlightColor` is `auto` (the style's accent) or a hex.
- Settings saved without a mode render as `background` with the old box
  colour, so earlier v2 rows keep their look.

**Motion** (`remotion/CaptionV2.tsx`):
- Entrances per style: pop, bounce, slide, blur, fade, or a word-by-word reveal.
- A short fade-and-lift exit, so chunks hand over smoothly.
- The highlight eases in over 3 frames and back out after the word ends.
- Long words scale less, so they never touch their neighbours.

**Layers:** stacked 3D shadow, glow, gradient fill, word boxes and chunk bubbles.

**9 new styles** (`v2Only`, hidden from the v1 picker): Spotlight (the v2
default), Glow pop, Retro 3D, Gradient, Bubble, Word reveal, Cinematic, Bold
box and Comic.
- Their Google Fonts (Montserrat, Poppins, Outfit, Anton, Bebas Neue, Archivo
  Black, Bangers) load in both the render and the picker preview.

**Defaults for new v2 videos:**
- Faceless and Gameplay: Spotlight, Small size, colour highlight.
- UGC and 3D: captions still Off by default; the same settings apply when turned on.

**v1 safety:** a v1 request that names a v2-only style is stored as `tiktok`
(`captionStyleForPipeline`, also applied on retry).

**Picker** (`CaptionPickerV2`): one screen with a live preview (the real
caption component on a simulated clock), the style grid, Position, Size, the
spoken-word mode and colour, and text colour under "More".

**Deploy:** captions are part of the Remotion composition, so redeploy the
Remotion site (dev and prod). There is no migration (`caption_settings` is jsonb).

## Owner steps (in order)
1. **Migrations** (SQL editor, dev first, then prod before merging):
   `supabase/migrations/20261101120000_pipeline_v2_foundation.sql`, then
   `supabase/migrations/20261101130000_duration_mode.sql`, then
   `supabase/migrations/20261101140000_presenter_voice_engine_scene_sound.sql`, then
   `supabase/migrations/20261101150000_genre_and_continuity.sql`.
2. **Remotion site** (the composition changed): `npm run remotion:lambda:deploy-site`.
3. **Env** (Cloudflare app + video workflow + executor; `.env.local` for dev):
   - `VIDEO_PIPELINE_V2=allowlist` and `VIDEO_PIPELINE_V2_USER_IDS=<your user id>`
     (later `on` for everyone). Run `npm run check:video-quality-env`.
   - Optional sharper FLUX 2 images: `VIDEO_FLUX2_RESOLUTION="2 MP"`.
     - It applies to every row and adds about $0.015 per Pro image.
     - If Replicate rejects the value (422), the image retries once at the
       default resolution, so a wrong value never fails a video.
4. **Transition sounds (optional):**
   `ELEVENLABS_API_KEY=... node scripts/generate-transition-sfx.mjs`, listen to
   the files, upload them with the printed `wrangler r2 object put` commands,
   then set `VIDEO_TRANSITION_SFX_ENABLED=true`. Leave it unset until every
   file is uploaded: a missing file fails the render.

5. **CreatVid voices** (Phase 3):
   - Run `REPLICATE_API_TOKEN=... node scripts/check-pruna-voices.mjs`. It
     checks the 30 voice and 10 language enum strings against the live
     schema; fix `lib/voice/pruna-voices.ts` if it reports a mismatch.
   - Optional previews: `node scripts/generate-pruna-voice-previews.mjs https://<portrait>`
     (~$2), then upload the MP3s to `voice-previews/pruna/`. The picker
     works without them; it says previews aren't available yet.

6. **Style thumbnails** (Phase 6): `REPLICATE_API_TOKEN=... node scripts/generate-style-thumbnails.mjs`
   (~$0.30), then upload the WebPs to `video-style/`. Until then the new style
   cards show a placeholder.

7. **Go live for everyone:** set `VIDEO_PIPELINE_V2=on`, then update the SEO
   copy listed under Phase 8.

## Verify
- `npm run test:pipeline-v2` (unit), `npm run test:video-render` (real Chromium:
  24fps paired whip-slide and hook card), plus the existing suites.
- `npm run test:pipeline-v2` also runs `tests/video-script/natural-duration.test.mjs`.
- Live (allowlisted account): generate one video per mode and check that the
  transitions are visible, the hook card shows, the captions highlight
  keywords, the Full AI / UGC renders are 24fps, and `provider_cost_usd` is set.
- Phase 2 checks: the length lands within target ± 7s and ends on a complete
  line, there is no slow-motion or frozen clip, long Full AI scenes cut to a
  second angle, gameplay over 30s changes clip instead of looping, and Auto
  length shows its confirm dialog before charging.
- Phase 5-6 checks:
  - A story with a recurring character keeps the same face and outfit across Full AI scenes.
  - Picking Horror changes the hook, structure, voice, transition and grade.
  - Auto detects the genre (check `resolved_genre`).
- Phase 3-4 checks:
  - UGC/3D are one take with continuous lips across camera changes, and
    CreatVid voices speak each supported language.
  - Full AI clips are sharp 768p (1080p on Ultra) with soft ambient sound.
  - `provider_cost_usd` matches the Replicate dashboard.

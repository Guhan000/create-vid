# Video pipeline v2: rollout runbook

Quality pipeline, built in phases. Done: Phase 1 (foundation + Remotion polish),
Phase 2 (natural duration), Phase 3 (UGC/3D single take), Phase 4 (Full AI on
Pro), Phase 5 (continuity), Phase 6 (genres, styles, scripts) and Phase 8
(credits, music choice, copy). The no-voiceover AI Film and AI Clip modes
(2026-11-02) have their own section below. Everything is behind a per-row `pipeline_version`; v1 output is unchanged.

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
  - `VIDEO_FLUX2_REFERENCE_PARAM=off` sends no references (scene images keep
    their tier, unconditioned).
  - Moving image Low (FLUX Schnell) takes no references, so it gets no sheet.
  - FLUX 3 is not used anywhere (removed 2026-11-22).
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

## AI Film + AI Clip (no voiceover, 2026-11-02)
Two new create modes, next to Faceless. All sound comes from the video model itself: no ElevenLabs narration, no music track. Faceless "Full AI Video" is now shown as **Animated AI Scenes** (display only; `video_type 'full_ai'` is unchanged).

Rows use `generator_family` `'ai_film'` / `'ai_clip'`, always `pipeline_version = 2`. Migration: `20261102120000_ai_film_and_clip.sql`:
- adds the two families;
- allows 1-15s `duration_seconds` for `ai_clip` only;
- adds the `ai_film_settings`, `ai_film_plan` and `ai_clip_settings` jsonb columns.

Both modes sit behind `VIDEO_AI_MODES=off|allowlist|on` + `VIDEO_AI_MODES_USER_IDS`. The Next app reads it: tabs, home cards, pages, actions and the upload route. The Workers never read it.

**Images** (`POST /api/references`):
- **Who:** signed-in, same-origin and flag-gated only.
- **Checks:** JPG/PNG/WebP detected from the bytes, still images only, ≤10 MB, 300-4096 px per side, aspect 2:5-5:2.
- **Rate limit:** 12/min and 150/day per user (the `consume_tool_rate_limits` RPC).
- **Storage:** `references/{userId}/{uuid}.{ext}` in R2.
- **Before charging:** create actions re-verify every key: it must be the caller's own and exist in R2 (`lib/references/validate.ts`), and URLs are rebuilt server-side.

**AI Film** (`lib/ai-film/*`; both orchestrators branch before any narrated step):
1. **Plan:** `prepare_ai_film`, with one planner call and a deterministic fallback. It writes:
   - whole-second shots of 5-15s that sum exactly to 30/60/90;
   - every count from the brief kept verbatim ("10 skeletons" → ten in every shot that shows them);
   - at most one spoken line per shot, with a delivery cue and ≤ 1.6 × (s − 1.5) words;
   - group screams and cheers in the shot's sound, not as dialogue;
   - a fixed voice card per speaker.

   A reference-free film with a recurring subject gets one FLUX 2 Max sheet. If the sheet fails, the film continues without it.
2. **Keyframes:** one per shot (`generate_scene_image`; FLUX 2 Pro for High, Max for Ultra), conditioned on that shot's references or the sheet. A flagged keyframe follows the shared v2 fallback: neutral rewrite → same model without references → FLUX 2 Max at `safety_tolerance: 5` → FLUX Schnell (last resort).
3. **Shots:** `generate_ai_film_video`, run one at a time and paced 12s apart.
   - **Model:** a shot with references uses Pro Reference; a shot without uses Pro. 768p cost mode; Ultra upscales to 1080p.
   - **Prompt rewriting:** "Natural" voice style keeps it on (turbo). "Expressive" turns it off on dialogue shots only (livelier, may add music).
   - **Audio check:** a dialogue shot under 60% of its line heard is re-rolled once (new seed, new job key) and the better take is kept. A stray voice in a sound-only shot is re-rolled once, then played at ambient level.
4. **Render:** the render input gets `aiFilm: true`:
   - windows equal the planned seconds (the ~0.3s clip tails are cut), so the film is exactly the target length;
   - clips play unmuted at 1×, with hard cuts, no hook, no music;
   - optional captions come from the final clips (`transcribe_final_scene_videos`).
   No Remotion component changed, so no Lambda redeploy.
5. **Credits:** 30s 550 (High) / 950 (Ultra); 60s ×2; 90s ×3; captions are extra. Rate card `2026-11-02-ai`. Margin is about 63% baseline at the lowest credit value.
6. **Length:** the form leads with **Auto** like the other create forms (`estimateAutoDuration`, mode `ai_film`). The user confirms the picked length and its cost before anything is charged; the row stores `duration_mode = 'auto'`. The film is cut to exactly that length.
7. **Form layout:** same as the other create forms. The right rail (and the Preview drawer below xl) plays a sample: `sample-video/ai-film.mp4` and `sample-video/ai-clip.mp4` in the dashboard asset bucket (`NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL`, default `https://media.creatvid.com/assets`). Until those are uploaded, the player shows "Sample video unavailable".
8. **Next episode:** `?from=<completed film>` reuses the references, look, format and dialogue language with a new prompt; the row stores `seriesFromId`. `&as=retry` refills every setting. The new episode keeps the same cast (`prepare_ai_film` → `loadSeriesCast`):
   - **Planner input:** the previous title and synopsis, the speakers' names, the recurring subject, and the keyframe prompts of the shots that show the cast.
   - **Voices:** a returning speaker's name is normalised to the series spelling and their **voice card is reused word for word**.
   - **Look, no references:** the recurring subject is kept, so the **previous sheet is reused** (no new drawing).
   - **Cast frames:** `plan.series.images` holds up to 2 previous keyframes, speaking shots first. Every keyframe without user references is conditioned on the sheet plus these frames, for identity only (not pose, background or composition).
   - **Limits:** voices come from the voice description, not a voice sample, so they are close but not bit-identical. Reference images remain the strongest way to lock a look.
9. **Dialogue language** (`lib/ai-film/language.ts`; `ai_film_settings.language`, BCP-47, default `en-US`; no migration):
   - **Offered:** the same 80+ languages as Faceless narration (`NARRATION_LANGUAGE_CANDIDATES`), in the form's "Dialogue language" picker. The owner confirmed native Tamil dialogue on Replicate (2026-11-02). Episodes keep the series' language.
   - **Planner:** a "DIALOGUE LANGUAGE: Tamil (தமிழ்), locale ta-IN" block tells it to write every line in natural spoken Tamil in its own script, with no transliteration and no English mixed in. Quoted lines from the brief are translated, and all other fields stay English. Voice cards add "speaks <Language> with a native accent".
   - **Line length:** budget = 1.6 words/s × (that language's narration rate ÷ English's) × (s − 1.5). English is unchanged (Tamil 7s → 5 words).
   - **Shot prompt:** `says in <Language>, <delivery>: "<line>"`, plus `Spoken language: Tamil (தமிழ்). <Name> says this exact Tamil line word for word with native pronunciation…`.
   - **Speech check:** non-English shots are transcribed with that language code. Lines are compared by segmenter words, keeping vowel signs, or by character for Chinese/Japanese.
   - **Captions:** use the language (`narrationLocale` / `languageCode`). English films keep auto-detected transcripts exactly as before.
   - **Spot checks:** p-video-2-pro publishes no dialogue language list. `node --env-file=.env.local scripts/test-ai-film-languages.mjs --langs ta,ja,ar` (≈$0.18 per language) checks individual languages.

**AI Clip** (`lib/ai-clip/*`):
- **Lineup** (`models.ts`, inputs verified against the Replicate schemas in `docs/ai-clip/model-schemas.json`), USD/s:

  | Model | Length | Resolutions | Images |
  |---|---|---|---|
  | Seedance 2.0 | 4-15s | 480/720/1080p: .08/.18/.45 | start+end, **or** ≤3 refs (`[ImageN]`) |
  | Seedance 2.0 Fast | 4-15s | 480/720p: .07/.15 | same |
  | Kling 4.0 | 3-15s | 720/1080p: .157/.235 | start+end+≤3 refs (`@image_N`, numbered after the frames) |
  | Wan 3 | 2-15s | 480/720/1080p: .025/.05/.10 | start |
  | Grok Imagine | 1-15s | 480/720p: .05 | start |
  | P-Video 2 | 1-15s | 720/1080p: .025/.05 | start+end |

- **Prompt:** sent word for word. The only addition is one reference-pointer line when references are attached and the prompt doesn't already use the model's syntax. Every model makes its own sound; none has an audio off switch.
- **Length:** 1-15s for every model. Below a model's minimum, the clip is generated at the minimum and a quick render trims it (`exactSeconds`, 30fps, 1×).
- **Credits:** `max(50, ceil5(usd/s × generated s × 400))`, +10 for the trim. Images never change the price.
- **Pipeline:** `generate_ai_clip_video` runs the model (resumable job key `ai-clip:<model>:<res>:d<s>`) and streams the clip into R2 with a byte count. `persist_ai_clip` then either completes the row directly (no render) or moves it to rendering for the trim.
- **Provider cost:** now counts any priced model, not only Pruna.

**Projects (all modes):**
- **Download:** links straight to `video_url`, as before. Rendered videos are the Remotion Lambda output: on S3, with `downloadBehavior: download`, so the browser saves them; note `video_object_key` is the S3 key, not an R2 key. Untrimmed AI Clips are stored on R2 and are uploaded with `Content-Disposition: attachment` for the same reason, since browsers ignore `<a download>` cross-origin. Clips stored before 2026-11-02 open in the player instead.
- **Missing poster:** a finished video with no image (e.g. an AI Clip without a start frame) shows its own first frame as the tile poster. It loads once the tile is near the viewport.

**Retry and next:** the Projects menu offers Try again on failed AI rows, Make next episode on finished films, and Make another clip on finished clips. History `retryVideoGeneration` re-runs the same create functions, so every image is re-verified.

**Known limits / watch items:**
- `provider_cost_usd` doesn't count re-rolled AI Film takes or the subject sheet (it undercounts slightly).
- 1-2s clips may be shorter than some platforms accept for auto-post. Watch the first scheduled posts.
- Unused uploaded images stay in R2 (no cleanup rule yet). Next episodes reuse their URLs.
- The planner fallback (if the LLM fails) makes a no-dialogue film from the brief.

**Owner steps for AI Film + AI Clip (in order):**
1. **Dev migration** (done 2026-11-02): run the verification SQL at the bottom of `20261102120000_ai_film_and_clip.sql`.
2. **Dev env** (Next app only): `VIDEO_AI_MODES=allowlist`, `VIDEO_AI_MODES_USER_IDS=<your user id>`. Restart.
3. **Workers:** run `npm run video-executor:check` (dry-run bundle). Deploy the **executor Worker first, then the workflow Worker** (both run new actions). No Remotion deploy.
4. **Test on dev** (see Verify → AI modes).
5. **Prod:** run the same migration in the prod SQL editor **before** merging. Merge to `main` (Cloudflare build). In the Cloudflare dashboard, set `VIDEO_AI_MODES=allowlist` + your id, deploy the executor then the workflow Worker, verify one film and one clip, then set `on`.
6. **Rollback:** set `VIDEO_AI_MODES=off`. The tabs, pages, actions and uploads close; in-flight jobs finish; nothing else changes.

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
   - **ElevenLabs voice list + previews** (capacity phase 1): the picker reads
     `voice-previews/elevenlabs/catalog.json` and plays one English MP3 per
     voice from R2; it never calls ElevenLabs TTS. Run
     `node --env-file=.env.prod scripts/generate-elevenlabs-voice-previews.mjs`
     (the production account's key; one request at a time, a few cents), then
     run the printed upload commands: MP3s first, catalog last. Re-run after
     adding or removing voices in ElevenLabs. Until the catalog exists the
     picker uses the live voice list, and voices without an R2 clip fall back
     to ElevenLabs' hosted sample.
   - **Music previews** (capacity phase 1): the picker plays the library MP3
     straight from R2 (`musicPreviewUrl`, host `NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL`
     or media.creatvid.com); there is no preview route and music is never
     composed on demand. A missing file shows "No preview is available for this
     track yet." Check with
     `node --env-file=.env.prod scripts/prewarm-music-previews.mjs` (report
     only, free: lists missing and short files); add `--upload` to compose the
     missing tracks, or `--replace-short` to also replace files shorter than
     80% of their catalog length (the old 10s previews). "Library track"
     background music loops this same file under the whole video.

6. **Style thumbnails** (Phase 6): `REPLICATE_API_TOKEN=... node scripts/generate-style-thumbnails.mjs`
   (~$0.30), then upload the WebPs to `video-style/`. Until then the new style
   cards show a placeholder.

7. **Go live for everyone:** set `VIDEO_PIPELINE_V2=on`, then update the SEO
   copy listed under Phase 8.

## Verify
- AI modes (allowlisted account), with `npm run test:ai-modes` passing first:
  - **AI Film, no references, 30s, Dialogue + Natural:**
    - exactly 30.0s;
    - each planned line audible and in sync, with one voice per character;
    - "10 skeletons…" shows ten;
    - 550 credits charged, and `provider_cost_usd` set.
  - **AI Film, with 2 references (character + place), 60s Ultra with captions:**
    - the characters match their references;
    - 1080p;
    - captions follow the spoken lines.
  - **Make next episode** on that film: the story continues; the references and look are reused.
  - **Sound effects only** film: no voices (group screams still play).
  - **AI Clip:**
    - Seedance 2.0 at 5s 720p: 360 credits, sound present.
    - Kling at 2s with a start frame: made at 3s, trimmed to exactly 2s, 295 credits, aspect follows the image.
    - Wan 3 at 1080p: sharp, cheap.
    - Grok at 1s.
  - **Failures:** a deliberately flagged prompt fails the row and refunds the credits.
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

## Capacity queue (provider gates)

Phased plan: 1 previews from R2, 2 queue columns + timeout backstop,
3 coordinator (shadow), 4 enforcement + plan priority, 5 Lambda/Replicate
gates + slower Replicate polling, 6 dashboard UI, 7 load test + rollout.

- **Coordinator:** `VideoCapacityCoordinator` Durable Object (one "global"
  instance) in the `creatvid-video-workflow` Worker, binding `VIDEO_CAPACITY`.
  Ledger logic: `lib/video-workflow/capacity.ts`.
- **Gates** (limits are Worker vars in `wrangler.video-workflow.jsonc`):

  | Gate | Steps | Limit |
  |---|---|---|
  | `voice` | `generate_voice` (v3/v4 = 2 units, Turbo timed speech = 1), `reconcile_narration_timing` (2), AI-composed `generate_music` (2) | `VIDEO_CAPACITY_VOICE_UNITS` 10 = ElevenLabs Creator (Pro: 20) |
  | `transcription` | `transcribe_voice`, `transcribe_presenter_take`, `transcribe_final_scene_videos` | `VIDEO_CAPACITY_TRANSCRIPTION_SLOTS` 15 |
  | `render` | one Lambda render attempt, trigger through finish; units = frames / 120 + 1 | `VIDEO_CAPACITY_RENDER_UNITS` 800 (AWS 1000) |
  | `media` | every Replicate start (images, clips, takes, shots; plan sheets = 3); a rate, not a held slot | `VIDEO_CAPACITY_MEDIA_PER_MINUTE` 300 (Replicate 600) |

  Library music is not gated; the short STT checks inside AI Film / 3D Story
  shots are not gated (they use the spare transcription headroom).
- **Mode** (`VIDEO_CAPACITY_MODE`): `shadow` takes and returns slots but never
  waits (logs `video_capacity_would_wait`); `on` makes a step wait its turn;
  `off` skips the coordinator. Coordinator or bookkeeping errors always fail
  open: the video carries on.
- **Order when waiting (`on`):** plan rank (Ultra Meter 1 5, Ultra Pro 4,
  Pro 3, Creator 2, Starter/Standard 1, no plan 0), +1 per 5 minutes waited,
  then arrival. Strict: a smaller request never jumps one waiting for room.
  A user over their own cap (voice calls at once: Starter 1, Creator 2,
  Pro 3, Ultra 5, at most pool - 1) waits without blocking others. A waiter
  that stops asking for 5 minutes leaves the line.
- **While waiting:** the generation row gets `queue_state` (gate, position,
  etaSeconds) + `queued_at`; the step sleeps 10-60s between asks. After 60
  minutes in line it fails with `queue_timeout` (refunded). The credit
  scheduler backstop catches waits whose workflow died (70 minutes).
- **Only new videos:** `/start` stamps `capacityGates: true`; instances created
  before the deploy never run the slot steps.
- **Watching:** Worker logs `video_capacity_queued`, `video_capacity_acquire`,
  `video_capacity_release` (`heldMs`), `video_capacity_fail_open`. Totals,
  waiting counts, average hold and wait times:
  `curl -H "Authorization: Bearer $VIDEO_WORKFLOW_TRIGGER_SECRET" "$VIDEO_WORKFLOW_URL/capacity"`.
- **Replicate polling:** 3s for video models and takes, 2s for images (was
  0.8-1.5s), so 100+ jobs in flight stay under Replicate's 3000 req/min.
- **Deploy order:** executor (`npm run video-executor:deploy`, adds the
  `get_capacity_profile` / `set_queue_state` / `clear_queue_state` actions),
  then `npx wrangler deploy --dry-run --config wrangler.video-workflow.jsonc`
  and `npm run video-workflow:deploy`. Run prod in `shadow` first; switch to
  `on` after checking `/capacity`.

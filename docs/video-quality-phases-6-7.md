# Phases 6–7: voice and music implementation

For the consolidated phases 0–8 environment and deployment checklist, see [Phase 8 rollout guide](video-quality-phase-8.md).
The later [faceless user-controls update](video-quality-user-controls.md) supersedes this document's statements that language and per-video music-direction controls are absent; the original 24 preview tracks still remain unchanged.

## Status

Voice/catalog, beat direction, timed Flash routing, music composition/palette, captions, ducking, and measured mastering are implemented behind backward-compatible defaults. **Code readiness is not production quality-exit approval.** Native-speaker review, paid model A/B benchmarks and deployment remain outstanding. No dashboard/theme changes, provider purchases, deployments or remote migrations were performed. Phase 8 development can proceed after the checks below; public activation still requires live evidence.

The React skill guided additive render props and conditional language-font loading. The Supabase skill guided nullable provenance fields, matching types, atomic step writes and authenticated read access. Official OpenAI documentation guided the strict, non-rewriting voice-director contract.

## Phase 6 — shipped

- Catalog discovery collects saved/default/personal/workspace/community categories, follows pagination, deduplicates, and caches account-scoped metadata for 60 seconds (32 query entries maximum). A 30-second request budget and 20-page/category cap fail explicitly rather than claim a partial catalog is complete. These are voices available through the account search endpoint, not automatic imports of every public marketplace voice.
- Exact gender/age/accent/style/use-case filters avoid substring false positives. Verified language/locale/model metadata supports native-voice ranking, localized provider previews and conservative model filters. Recommended IDs are configured by the operator. Model metadata is not proof of account entitlement or subjective quality.
- Preview API supports `locale` for English, Tamil, Hindi, Spanish, French, Japanese, Chinese, Arabic and Hebrew. Flash 2.5 is opt-in; Turbo 2.5 stays the default. Hebrew previews use v3 because the v2.5 family does not cover that language. No arbitrary user-supplied preview text is accepted.
- Faceless story narration can select v4, v3 or Multilingual v2. It retains one chosen voice and uses locale and production-plan audience/emotion/narrator context. Validated beat direction covers tone, energy, pace, pauses, exact-source emphasis, stability and expression. Expressive models receive delivery tags and locale-aware emphasis casing; approved scripts/captions stay unchanged. Numeric stability is aggregated for the single narration request, not applied independently to stitched phrases. Expressive models do not receive unsupported global speed/style controls. Tags are best-effort, and casing emphasis has limited effect in scripts without case.
- Approved, version-pinned pronunciation dictionaries can be selected per locale/language. No model-generated phonetic replacement is silently substituted into approved narration. Use alias dictionaries supported by the selected model; test actual pronunciations before launch.
- v4 has one v3 fallback; v3 has one Multilingual v2 fallback where the launch language is supported. Multilingual v2 has no repeated same-model fallback. Identity and language are never changed to recover. Actual model and directing/fallback provenance are persisted.
- Presenter/timed speech retains Turbo by default. `ELEVENLABS_TIMED_MODEL=eleven_flash_v2_5` opts both bounded timing attempts into Flash and records the actual model. Activation still needs duration/quality benchmarks; estimated MP3 runtime is not a hard duration guarantee.
- Optional multilingual captions use script-specific Noto fonts, RTL direction/logical spacing, CJK character limits/no artificial word spaces and language punctuation. Source punctuation/casing is restored only when all recognized word tokens agree; mismatches keep STT text/timestamps. This is conservative reconciliation, not forced alignment of missing words.
- Arabic/Hebrew script locales are now accepted by the backend. Duration rates remain estimates awaiting native-language validation. Existing UI has no new language controls: callers must supply the existing `narrationLocale` action parameter and preview `locale` explicitly.

## Phase 7 — shipped

- Existing `music_v1` SDK path is preserved; an opt-in `music_v2_5` HTTP adapter uses the documented chunk-plan wire format, with timeout, response-type/size checks and no hidden paid model fallback. The installed SDK only types v1, so no unsafe type assertion is used to send v2.5 through it.
- Story music uses measured narration duration, hook/setup/escalation/reveal/ending chunks, matching narration beat cues when available, and provider-safe minimum section lengths. Too-short section requests are clamped to at least three seconds; a generic proportional arc is used when reliable beat cues are unavailable. The resolved plan/model/duration are persisted.
- The existing 24 presets remain unchanged in the UI. A validated backend palette expands their generated variations through mood, genre, energy, BPM or BPM range, instrumentation, cultural direction, narrative use case, cinematic/social presentation, percussion, brightness and loopability. It does not add new preview-library files or a new picker.
- Culture is an explicit creative choice, never inferred from the narration language. Music stays instrumental in intent: no narration is copied into lyrics. Prompt requests use `force_instrumental`; composition plans instead use instrumental styles, empty lyrical content and vocal exclusions. The provider disallows `force_instrumental` with a plan, so listening QA must verify no vocal leakage.
- Render props freeze an optional speech-timestamp envelope. Music ducks during speech, more strongly for high-intensity/bass-heavy tracks, lifts in pauses, and fades at the beginning/end. Volume zero remains zero. The envelope extends across loop iterations and uses the same time scaling as the rendered narration. Existing fixed volume remains unchanged when disabled.
- Optional Node/FFmpeg mastering normalizes voice to -16 LUFS, music assets to -20 LUFS, and the rendered mix to -14 LUFS, with ±1 LU tolerance and an encoded true-peak ceiling of -1 dBTP. Two-pass loudnorm includes peak control, then the encoded output is measured again. Silence, missing audio, out-of-tolerance loudness or peaks fail closed. Final video is stream-copied (no visual re-encode). Reports are persisted with voice/music/final-output metadata. Existing user music volume and ducking remain authoritative; asset normalization does not guarantee a fixed speech/music level difference.
- Both orchestrators share the mastering integration. Disabled mode makes no mastering calls. Enabled mode checks readiness before synthesis/composition, masters assets before upload, and requires final mastering before publishing completion. Final-render retries reuse a URL-keyed R2 result. See [deployment and evidence guide](audio-mastering.md).

### External validation and intentional limits

- The mastering service must be deployed separately before enabling its flag. Cloudflare does not run FFmpeg. Synthetic local measurements passed; production media and infrastructure still need verification. Timestamp ducking is not waveform sidechain compression.
- Independent phrase-level numeric provider settings, automatic phonetic rewrites, audio-reference music conditioning and a multilingual preview UI are not added. Numeric parameters are whole-request controls; local delivery is conveyed through supported expressive-model mechanisms. Reference-audio uploads and new UI remain outside this backend-only implementation.
- Native-language pronunciation/accent/caption sign-off; real v4/v3/Multilingual-v2 and v2.5/v1 quality/cost/latency comparisons; rendered non-Latin glyph inspection; availability/permissions on your provider accounts. Offline tests do not establish these outcomes.

## Required changes on your side

1. Apply all pending earlier migrations, including `20261016160000_add_audio_production_metadata.sql` and `20261017100000_add_measured_audio_mastering.sql` **before deploying this app version**. The latter adds nullable `voice_mastering` and `audio_mastering`; existing ownership/RLS remains unchanged. Types, step writes and `readScriptPlan()` owner-scoped reads are wired together.
2. Redeploy the app/backend and Remotion site. Keep the existing shared-step executor URL/configuration. Both Inngest and the Cloudflare executor use the changed shared audio functions; the executor returns voice metadata without changing the worker request contract. No new worker bindings or secrets are needed.
3. Leave flags off for the initial deployment. Drain in-flight jobs before changing audio flags/models: current audio choices are recorded after generation, not frozen as a whole-job rollout assignment.
4. Enable and compare one change at a time on private test generations. Ensure rendering can reach the Google font assets for multilingual captions. Test representative phone numbers, prices, names, dates, code-switching, RTL text and CJK lines.

Safe initial environment (app/backend; renderer behavior is serialized into props):

```dotenv
VIDEO_STORY_VOICE_ENABLED=false
ELEVENLABS_NARRATION_MODEL=eleven_v3
ELEVENLABS_PREVIEW_MODEL=eleven_turbo_v2_5
VIDEO_MULTILINGUAL_CAPTIONS_ENABLED=false
VIDEO_STORY_MUSIC_ENABLED=false
ELEVENLABS_MUSIC_MODEL=music_v1
VIDEO_MUSIC_DUCKING_ENABLED=false
ELEVENLABS_TIMED_MODEL=eleven_turbo_v2_5
VIDEO_AUDIO_MASTERING_ENABLED=false
```

Candidate settings, only after account/access checks:

```dotenv
VIDEO_STORY_VOICE_ENABLED=true
ELEVENLABS_NARRATION_MODEL=eleven_v4
ELEVENLABS_PREVIEW_MODEL=eleven_flash_v2_5
VIDEO_MULTILINGUAL_CAPTIONS_ENABLED=true
VIDEO_STORY_MUSIC_ENABLED=true
ELEVENLABS_MUSIC_MODEL=music_v2_5
VIDEO_MUSIC_DUCKING_ENABLED=true
ELEVENLABS_TIMED_MODEL=eleven_flash_v2_5
# Only after deploying/verifying the mastering service:
VIDEO_AUDIO_MASTERING_ENABLED=true
AUDIO_MASTERING_URL=https://YOUR_PRIVATE_MASTERING_HOST
AUDIO_MASTERING_TOKEN=REPLACE_WITH_A_STRONG_SHARED_SECRET
```

`OPENAI_VOICE_DIRECTOR_MODEL` and existing OpenAI/ElevenLabs/R2/Remotion credentials remain in use. Story planning from earlier phases supplies the richer voice/music context; without it the profile/arc is generic. Do not change narration models on avatar/talking-character paths expecting this faceless flag to migrate them.

Optional configuration examples (replace placeholders with approved values; do not paste placeholder IDs into production):

```dotenv
ELEVENLABS_RECOMMENDED_VOICE_IDS=VOICE_ID_ONE,VOICE_ID_TWO
ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON={"ta-IN":[{"pronunciationDictionaryId":"DICT_ID","versionId":"VERSION_ID"}]}
VIDEO_MUSIC_PALETTE_JSON={"mood":"hopeful","genre":"ambient acoustic","energy":"low","instruments":["piano","soft strings"],"percussion":"light","brightness":"neutral","bpmRange":[80,95],"narrativeUseCase":"documentary","presentation":"cinematic","loopable":true}
```

The palette is operator-wide, not a per-user UI setting. Leave it unset to preserve selected preset differentiation. Neither a locale nor a recommended voice ID automatically changes a user's selected narrator.

API examples (existing authenticated routes):

```text
GET /api/faceless/voices?language=ta&locale=ta-IN&modelId=eleven_v4
POST /api/faceless/voice-preview
{"elevenLabsVoiceId":"APPROVED_VOICE_ID","locale":"ta-IN"}
```

Rollback: drain in-flight jobs, disable all five `VIDEO_*_ENABLED` audio flags above and restore v3/Turbo/v1 model values (including timed Turbo). Keep additive migrations and the new Remotion deployment; old props remain valid. Existing rendered jobs retain their serialized envelope/caption settings and stored audio. Do not drop metadata columns while this backend is running.

## Verification and launch gate

Run `npm run test:audio-mastering`, `npm run test:video-audio`, the four existing pipeline suites, `npm run test:video-render`, `npm run test:billing`, TypeScript and scoped ESLint. Audio tests mock all paid provider/storage boundaries. Real FFmpeg tests measure encoded voice/music loudness and reject silence. The real render test verifies speech/pause gain and fades from decoded PCM, visual cut/hold behavior, and final MP4 loudness/true peak with unchanged video duration. Docker image/deployment and live providers are not covered by these local tests.

For each launch locale and story genre, compare identical approved scripts/voices with at least three control/candidate runs. Save provider model IDs, complete attempts/retries, actual billed cost, latency, native-speaker ratings (script, pronunciation, accent, naturalness, captions, timing), music intelligibility/vocal leakage and measured LUFS/true peak. Include a bass-heavy bed, long pauses, music-off, different aspects and legacy generations. Do not mark missing reviews/costs as zero or passed. Verify credit margins before public model activation; billing prices were not changed.

`npm run eval:video-audio -- --report=/absolute/path/to/actual-runs.json` checks supplied paired evidence; it does not call providers or fabricate reviews. Missing reviews/costs or quality/loudness regressions keep the release gate closed. See the deployment guide for the report contract and thresholds.

## Local verification — 2026-10-17

- TypeScript (`tsc --noEmit`), scoped ESLint and `git diff --check`: passed.
- Audio-production suite: 24 tests; mastering/control suite: 10 tests, including real encoded voice/music measurement and silence rejection.
- Script, timing, visual-model and quality-pipeline suites: passed. Billing regression suite: passed.
- Real Chromium/Remotion/FFmpeg smoke: passed cuts, dissolve, freeze tail, timing, decoded ducking/fades, and final MP4 loudness/true peak with preserved video duration.
- Node mastering-service bundle: built successfully. Docker image, TLS ingress, real storage/provider connectivity and native-speaker/cost/latency benchmarks remain deployment/live checks.
- Evidence CLI reports `evidence-required` without supplied real reviews; it does not mark production approved.

## Provider references checked

- [ElevenLabs models and language coverage](https://elevenlabs.io/docs/overview/models)
- [Voice search and pagination](https://elevenlabs.io/docs/api-reference/voices/search)
- [Music composition plans](https://elevenlabs.io/docs/eleven-api/guides/how-to/music/composition-plans)
- [Music request contract](https://elevenlabs.io/docs/api-reference/music/compose)
- [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

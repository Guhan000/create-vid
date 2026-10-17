# Audio mastering deployment and release evidence

This is an optional service, not a Cloudflare Worker or a new UI. Keep `VIDEO_AUDIO_MASTERING_ENABLED=false` until deployed and verified. It runs FFmpeg away from request-constrained Workers and reuses the existing R2 bucket. No deployment or infrastructure purchase is automated.

## Deployment

1. Apply `20261017100000_add_measured_audio_mastering.sql` after the preceding audio metadata migration. Deploy the updated backend and Remotion site with audio flags off.
2. Build from the repository root: `docker build -f services/audio-mastering/Dockerfile -t creatvid-audio-mastering .`. The image runs Node 22 and system FFmpeg as a non-root user. The bundle was built locally; the Docker image itself still needs your build/deployment check.
3. Run behind authenticated HTTPS ingress, with at least 1 GiB RAM, writable bounded `/tmp`, one active job per instance, and an ingress timeout of at least 300 seconds. Use a read-only root filesystem, no privileged capabilities, process/CPU/memory limits, and restricted egress to your source storage and R2. Do not expose plain port 8080 publicly. Use exact owned storage hostnames, never arbitrary user-controlled domains or wildcard DNS. The service disallows URL credentials, IP-literal sources and redirects; the operator allowlist is a trust boundary, not an arbitrary URL proxy.
4. Configure the service secrets below in your hosting secret store. Use bucket-scoped R2 credentials with only necessary object read/write permissions. Never commit them or put them in `NEXT_PUBLIC_*` variables.
5. Check authenticated `GET /ready` through ingress, then test voice, music and final MP4 jobs privately. `GET /health` only checks process liveness; `/ready` checks FFmpeg loudnorm and idle capacity. It does not prove R2 credentials/egress permissions. Concurrent requests receive 429; scale instances for demand before activation.
6. Set the backend URL/token, then opt into mastering and ducking together for private evaluation. Both Inngest and the internal workflow-step endpoint use these shared functions; no new Cloudflare Worker bindings are required.

Service environment:

```dotenv
PORT=8080
AUDIO_MASTERING_TOKEN=YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
AUDIO_MASTERING_SOURCE_HOSTS=YOUR_EXACT_REMOTION_OUTPUT_HOST,YOUR_EXACT_R2_PUBLIC_HOST
R2_ACCOUNT_ID=YOUR_ACCOUNT
R2_ACCESS_KEY_ID=YOUR_BUCKET_SCOPED_KEY
R2_SECRET_ACCESS_KEY=YOUR_SECRET
R2_BUCKET_NAME=YOUR_EXISTING_BUCKET
R2_PUBLIC_BASE_URL=https://YOUR_EXISTING_MEDIA_HOST
# Optional; Docker defaults to its installed ffmpeg:
AUDIO_MASTERING_FFMPEG=ffmpeg
```

App/backend environment:

```dotenv
VIDEO_AUDIO_MASTERING_ENABLED=false
AUDIO_MASTERING_URL=https://YOUR_PRIVATE_MASTERING_HOST
AUDIO_MASTERING_TOKEN=SAME_SHARED_SECRET_AS_SERVICE
# Enable together only after private verification:
VIDEO_MUSIC_DUCKING_ENABLED=false
```

The service URL must be a root HTTPS origin, with no credentials, query or path prefix. Existing backend R2 variables must match the service. Keep the service's source allowlist in sync with actual Remotion `outputFile` hostnames; do not use an example hostname verbatim.

## Processing and failure behavior

- Voice/music requests carry MP3 bytes (32 MiB limit). The service returns an MP3 plus a validated measurement header; the backend uploads only the accepted output.
- Final rendering sends an approved HTTPS source URL (256 MiB input limit). The service copies video packets and normalizes/encodes audio, verifies the encoded file, then uploads to `audio-mastering/<sha256>/master.mp4`. R2 metadata retains the measurement report for retry reuse. The cache assumes immutable render URLs; change the cache version when changing processing settings.
- Targets: voice -16 LUFS, music asset -20 LUFS, final mix -14 LUFS; tolerance ±1 LU; all accepted outputs at or below -1 dBTP. Internal headroom and a bounded retry handle codec peak overshoot. Silent/missing audio and out-of-target results fail; there is no silent bypass when enabled.
- User music volume is not overridden. Asset LUFS and timestamp ducking do not guarantee a fixed 10–16 dB speech/music separation for every mix. Inspect intelligibility on bass-heavy and quiet-voice cases; final normalization cannot repair masking.
- Each FFmpeg process is limited to 120 seconds and the mastering sequence to 180 seconds. Source download is bounded separately. HTTP requests are bounded too. Short-form jobs are the supported workload; oversized/slow jobs fail instead of consuming unlimited resources.
- Readiness is checked before paid TTS/music calls but does not reserve capacity. A failure after generation can still cause provider costs on a workflow retry; no claim of exactly-once paid synthesis is made. Final-render retry caching does not deduplicate voice provider calls.
- Drain jobs before toggling flags or models. Disabling mastering preserves the legacy path, not previously stored mastered assets. Keep schema columns on rollback. Rotate the shared token on both service and backend.

## Live release evidence

Run `npm run eval:video-audio` to print required evidence without any provider calls. Then supply an array matching `AudioBenchmarkRun` in `lib/audio-mastering/release-gate.ts`:

```text
npm run eval:video-audio -- --report=/absolute/path/to/actual-runs.json --locales=en-US,ta-IN
```

Omit `--locales` to require all nine launch locales. At least three matched control/candidate cases are required per locale and kind (`narration`, `timed`, `music`). Each record describes a complete rendered video, including real final-mix measurements, actual model ID, script hash, selected voice, total billed attempt cost and end-to-end latency. Include named native-speaker review and 1–5 pronunciation/accent/naturalness/captions/timing/intelligibility scores. Candidates need scores ≥4 without regression, final -14±1 LUFS and ≤-1 dBTP. Cost must not increase and latency must stay within 20% of control; exceptions need a separate explicit release decision, not edited evidence. Report collection and native reviews are manual; this command validates evidence, it does not generate it.

Listening QA must additionally cover vocal leakage, music-off, loop edges, multilingual glyphs, code-switching, names/numbers, bass-heavy beds and representative genres. Account entitlement, production capacity and real latency/cost are still external checks. Passing synthetic tests permits Phase 8 development, not automatic public activation.

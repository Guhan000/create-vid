import type { VideoGenerationRow } from "../types/database";
import type { MainVideoInputProps } from "../remotion/types";
import type { MasteringReport } from "../audio-mastering/contract";
import { validateMasteringReport } from "../audio-mastering/contract";
import { captionLanguage } from "../captions/locale";
import { check, unverified, type QualityCheck } from "./gate-contract";

const normalized = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export function measuredChecks(
  report: MasteringReport | null | undefined,
  kind: "voice" | "video",
): QualityCheck[] {
  if (!report)
    return [
      unverified(
        `${kind}_loudness_peak`,
        "No encoded waveform measurement; enable mastering to measure.",
      ),
    ];
  try {
    validateMasteringReport(report, kind);
    return [
      check(
        `${kind}_loudness_peak`,
        true,
        `Measured ${report.after.integratedLufs} LUFS / ${report.after.truePeakDbtp} dBTP.`,
      ),
    ];
  } catch {
    return [
      check(
        `${kind}_loudness_peak`,
        false,
        "Measured output does not meet the loudness/peak contract.",
      ),
    ];
  }
}
/** Deterministic evidence only. Metadata is not a substitute for listening/vision. */
export function preflightChecks(
  row: VideoGenerationRow,
  props: MainVideoInputProps,
): QualityCheck[] {
  const scenes = row.scenes ?? [],
    words = row.transcript?.words.filter((w) => w.type === "word") ?? [];
  const checks: QualityCheck[] = [
    check(
      "assets_present",
      scenes.length > 0 &&
        scenes.length === props.scenes.length &&
        new Set(props.scenes.map((s) => s.index)).size ===
          props.scenes.length &&
        props.scenes.every((s) => {
          const persisted = scenes.find((scene) => scene.index === s.index);
          const url = s.sourceType === "video" ? s.videoUrl : s.imageUrl;
          return Boolean(
            url &&
            url ===
              (s.sourceType === "video"
                ? persisted?.video?.url
                : persisted?.image?.url),
          );
        }),
      "Every planned scene must have a rendered asset.",
    ),
    check(
      "missing_audio",
      Boolean(
        row.voice_audio_url && props.voiceAudioUrl === row.voice_audio_url,
      ),
      "Faceless narration must reference the persisted audio.",
    ),
    row.voice_id
      ? check(
          "voice_selection",
          true,
          "A selected voice ID is persisted; acoustic identity requires listening review.",
        )
      : unverified("voice_selection", "No selected voice ID available."),
    check(
      "transcript_language",
      Boolean(row.transcript?.languageCode) &&
        captionLanguage(row.transcript?.languageCode) ===
          captionLanguage(row.narration_locale),
      "Detected transcript language must match requested narration locale.",
    ),
    check(
      "caption_narration_match",
      Boolean(words.length && row.full_voiceover_script) &&
        normalized(words.map((w) => w.text).join(" ")) ===
          normalized(row.full_voiceover_script ?? ""),
      "Recognized speech must match approved narration (ignores casing/punctuation; code-switching needs review).",
    ),
    check(
      "frame_coverage",
      props.scenes.length > 0 &&
        props.scenes[0].startFrame === 0 &&
        props.scenes.at(-1)?.endFrame === props.durationInFrames &&
        props.scenes.every(
          (s, i) =>
            s.endFrame > s.startFrame &&
            (!i || s.startFrame === props.scenes[i - 1].endFrame),
        ),
      "Scene windows must cover every output frame once.",
    ),
    check(
      "pacing",
      props.scenes.every(
        (s) =>
          (s.endFrame - s.startFrame) / props.fps >= 0.5 &&
          (s.endFrame - s.startFrame) / props.fps <= 15,
      ),
      "Structural scene span range: 0.5–15 seconds; editorial pacing still requires review.",
    ),
    unverified(
      "pronunciation_acoustic_identity",
      "Transcript equality cannot prove accent, pronunciation or speaker identity; native listening required.",
    ),
    ...measuredChecks(row.voice_mastering, "voice"),
  ];
  const duration = row.transcript?.audioDurationSecs;
  if (props.captions && props.captions.styleId !== "off") {
    checks.push(
      check(
        "rendered_caption_match",
        normalized(props.captions.chunks.map((c) => c.text).join(" ")) ===
          normalized(words.map((w) => w.text).join(" ")) &&
          props.captions.chunks.every(
            (c) =>
              Number.isFinite(c.startFrame) &&
              Number.isFinite(c.endFrame) &&
              c.startFrame >= 0 &&
              c.endFrame > c.startFrame &&
              c.endFrame <= props.durationInFrames,
          ),
        "Serialized captions must match recognized speech and stay within output bounds.",
      ),
    );
  }
  const ordered =
    words.length > 0 &&
    words.every(
      (w, i) =>
        Number.isFinite(w.start) &&
        Number.isFinite(w.end) &&
        w.start >= 0 &&
        w.end > w.start &&
        (!i || w.start >= words[i - 1].end - 0.05),
    );
  checks.push(
    check(
      "speech_timestamps",
      ordered,
      "Speech timestamps must be finite, positive and ordered.",
    ),
  );
  if (ordered && duration && Number.isFinite(duration)) {
    const gaps = words.slice(1).map((w, i) => w.start - words[i].end);
    checks.push(
      check(
        "long_speech_gap",
        Math.max(0, ...gaps) <= 3,
        "No internal speech gap over 3s; transcript-derived, not waveform silence detection.",
      ),
    );
    checks.push(
      check(
        "audio_duration",
        Math.abs(duration / (props.durationInFrames / props.fps) - 1) <= 0.15,
        "Measured narration must be within 15% of output runtime.",
      ),
    );
    checks.push(
      check(
        "speech_edges",
        words[0].start <= 1.5 &&
          duration - words.at(-1)!.end <= 2 &&
          words.at(-1)!.end <= duration + 0.1,
        "Speech starts within 1.5s and ends within 2s of audio boundaries.",
      ),
    );
  } else
    checks.push(
      unverified(
        "speech_gaps_duration_edges",
        "Missing reliable timing evidence.",
      ),
    );
  const stock = scenes
    .filter((s) => s.video?.provider)
    .map(
      (s) =>
        `${s.video!.provider}:${s.video!.sourceId ?? s.video!.sourceUrl ?? s.video!.url}`,
    );
  checks.push(
    check(
      "duplicate_stock",
      new Set(stock).size === stock.length,
      "Repeated provider/source IDs are rejected; visually identical reuploads need perceptual review.",
    ),
  );
  for (const scene of scenes) {
    const rendered = props.scenes.find((s) => s.index === scene.index);
    const review =
      rendered?.sourceType === "image" ? scene.image?.qualityReview : undefined;
    checks.push(
      review
        ? check(
            `visual_${scene.index}`,
            review.status === "approved",
            "Existing sampled review covers anatomy, identity, artifacts/watermarks, crop and relevance; not unseen frames.",
          )
        : unverified(
            `visual_${scene.index}`,
            "No matching sampled review for this rendered asset (including video motion).",
          ),
    );
    const video = scene.video;
    if (rendered?.sourceType === "image")
      checks.push(
        unverified(
          `resolution_${scene.index}`,
          "No decoded pixel dimensions until native inspection runs.",
        ),
      );
    if (rendered?.sourceType === "video")
      checks.push(
        video?.width && video.height
          ? check(
              `resolution_${scene.index}`,
              Math.min(video.width, video.height) >= 720,
              "Measured source short edge must be at least 720px.",
            )
          : unverified(
              `resolution_${scene.index}`,
              "Requested resolution is not measured pixel evidence.",
            ),
      );
  }
  if (props.backgroundMusic && props.backgroundMusic.volume > 0) {
    checks.push(
      // With ducking switched off no envelope is ever built, so a hard check
      // would reject every video that has music.
      process.env.VIDEO_MUSIC_DUCKING_ENABLED === "true"
        ? check(
            "music_ducking",
            Boolean(props.backgroundMusic.envelope),
            "Speech ducking/fades must be serialized for an audible music bed.",
          )
        : unverified(
            "music_ducking",
            "Music ducking is disabled (VIDEO_MUSIC_DUCKING_ENABLED); the mix relies on the fixed music volume.",
          ),
    );
    checks.push(
      unverified(
        "music_masking",
        "Gain envelopes cannot prove perceptual intelligibility; listen to the final mix.",
      ),
    );
  }
  checks.push(
    unverified(
      "abrupt_audio_edges",
      "Timestamp bounds do not prove click-free waveform edges; listen to the final mix.",
    ),
  );
  return checks;
}

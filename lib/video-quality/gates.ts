import { retriableStepError } from "@/lib/video-workflow/errors";
import { createAdminClient } from "../supabase/admin";
import type { VideoGenerationRow } from "../types/database";
import type { VideoScriptPack } from "../video-script/types";
import type { MainVideoInputProps } from "../remotion/types";
import type { LambdaRenderResult } from "../remotion/render-lambda";
import {
  check,
  enforceQualityReport,
  qaPolicy,
  reportStatus,
  unverified,
  type QaStage,
  type QualityReport,
} from "./gate-contract";
import { reviewScript } from "./script-review";
import { measuredChecks, preflightChecks } from "./preflight";
import { inspectRemoteMedia } from "./media-inspection";
import { reviewVisualFrames, type VisualReview } from "./visual-review";

const columns = {
  script: "script_quality_report",
  pre_render: "pre_render_quality_report",
  final: "final_quality_report",
} as const;
async function fingerprint(input: unknown) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(input)),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function isAvailabilityCheck(id: string): boolean {
  return /_available(?:_\d+)?$/.test(id);
}

function reviewWasUnavailable(report: QualityReport): boolean {
  return report.checks.some((c) => c.status === "failed" && isAvailabilityCheck(c.id));
}

async function runGate(
  generationId: string,
  stage: QaStage,
  input: VideoScriptPack | MainVideoInputProps | LambdaRenderResult,
): Promise<void> {
  const policy = qaPolicy(stage);
  if (policy.mode === "off") return; // Preserve legacy behavior, including no extra DB/provider reads.
  const db = createAdminClient();
  const { data, error } = await db
    .from("video_generations")
    .select("*")
    .eq("id", generationId)
    .single();
  if (error || !data)
    throw new Error("Could not read generation for quality review.");
  const row = data as VideoGenerationRow;
  if (row.generator_family !== "faceless") return;
  const evidence =
    stage === "pre_render"
      ? {
          scenes: row.scenes,
          transcript: row.transcript,
          script: row.full_voiceover_script,
          voice: row.voice_id,
          audio: row.voice_audio_url,
          mastering: row.voice_mastering,
        }
      : null;
  const hash = await fingerprint({
    version: 1,
    stage,
    input,
    locale: row.narration_locale,
    duration: row.duration_seconds,
    evidence,
    policy,
    reviewerModel:
      stage === "script"
        ? (process.env.OPENAI_SCRIPT_QA_MODEL ??
          process.env.OPENAI_SCRIPT_MODEL ??
          "gpt-6-luna")
        : null,
    mediaInspection: process.env.VIDEO_QA_MEDIA_INSPECTION_ENABLED,
    visualReview: process.env.VIDEO_VISUAL_QA_ENABLED,
    visualModel: process.env.OPENAI_VISUAL_QA_MODEL,
    maxAssets: process.env.VIDEO_QA_MAX_MEDIA_ASSETS,
  });
  const cached = row[columns[stage]];
  // A report that failed only because a reviewer/inspector was unavailable is
  // not reused: the retry must get a fresh chance to review.
  if (cached?.version === 1 && cached.fingerprint === hash && !reviewWasUnavailable(cached)) {
    enforceQualityReport(cached);
    return;
  }
  const report: QualityReport = {
    version: 1,
    stage,
    ...policy,
    fingerprint: hash,
    checkedAt: new Date().toISOString(),
    status: "needs_review",
    checks: [],
  };
  if (stage === "script") {
    const script = input as VideoScriptPack;
    const normalize = (text: string) => text.trim().replace(/\s+/g, " ");
    report.checks.push(
      check(
        "script_integrity",
        script.scenes.length > 0 &&
          script.scenes.length <= 100 &&
          normalize(script.scenes.map((s) => s.voiceover).join(" ")) ===
            normalize(script.fullVoiceoverScript),
        "Scene narration must match the approved full script.",
      ),
    );
    if (
      script.fullVoiceoverScript.length > 20000 ||
      script.scenes.some((s) => s.imagePrompt.length > 6000)
    )
      report.checks.push(
        check(
          "review_size",
          false,
          "Script exceeds bounded review input limits.",
        ),
      );
    if (report.checks.every((c) => c.status === "passed")) {
      try {
        const review = await reviewScript(script, row.narration_locale, row.prompt, row.script_mode);
        report.checks.push(...review.checks);
        report.reviewer = review.reviewer;
      } catch {
        report.checks.push(
          check(
            "script_review_available",
            false,
            "Reviewer unavailable/refused/invalid. No semantic approval recorded.",
          ),
        );
      }
    }
    report.checks.push(
      unverified(
        "spoken_duration",
        "Actual speech duration is checked after transcription, not guessed from text.",
      ),
    );
  } else if (stage === "pre_render") {
    const props = input as MainVideoInputProps;
    report.checks = preflightChecks(row, props);
    if (process.env.VIDEO_QA_MEDIA_INSPECTION_ENABLED === "true") {
      if (row.voice_audio_url) {
        try {
          const audio = await inspectRemoteMedia(row.voice_audio_url, "audio");
          report.checks.push(
            check(
              "waveform_audio_present",
              audio.hasAudio && Boolean(audio.audio),
              "Inspection must find a measurable audio stream.",
            ),
          );
          if (audio.audio) {
            report.checks.push(
              check(
                "waveform_silence",
                audio.audio.longestSilenceSeconds <= 3,
                "No waveform silence >3s at -45dB threshold.",
              ),
            );
            report.checks.push(
              check(
                "waveform_clipping",
                audio.audio.truePeakDbtp <= -1,
                "Decoded narration true peak must not exceed -1dBTP.",
              ),
            );
          }
        } catch {
          report.checks.push(
            check(
              "audio_inspection_available",
              false,
              "Configured audio inspection failed; no waveform approval.",
            ),
          );
        }
      }
      const limit = Number(process.env.VIDEO_QA_MAX_MEDIA_ASSETS ?? 12);
      if (!Number.isInteger(limit) || limit < 1 || limit > 40)
        throw new Error("VIDEO_QA_MAX_MEDIA_ASSETS must be 1..40.");
      const { data: stored, error: reviewError } = await db
        .from("video_asset_reviews")
        .select("*")
        .eq("generation_id", generationId);
      if (reviewError) throw new Error("Could not read asset review evidence.");
      for (const rendered of props.scenes.slice(0, limit)) {
        const scene = row.scenes?.find((s) => s.index === rendered.index);
        const assetUrl =
          rendered.sourceType === "video"
            ? rendered.videoUrl
            : rendered.imageUrl;
        if (!scene || !assetUrl) continue;
        try {
          const referenceUrl = row.visual_anchor?.image.imageUrl;
          const brief = JSON.stringify({
            narration: scene.voiceover,
            visualIntent: scene.imagePrompt,
            task: "Check relevance to both narration and visual intent; flag contradictions.",
          });
          const assetId = `qa8:${await fingerprint({ url: assetUrl, predictionId: rendered.sourceType === "video" ? scene.video?.predictionId : scene.image?.predictionId, kind: rendered.sourceType, brief, referenceUrl, referencePredictionId: row.visual_anchor?.image.predictionId, model: process.env.OPENAI_VISUAL_QA_MODEL ?? process.env.OPENAI_SCRIPT_MODEL ?? "gpt-6-luna" })}`;
          type InspectedReview = VisualReview & {
            inspection?: { width: number; height: number; duration: number };
          };
          let visual = stored?.find(
            (r) => r.asset_id === assetId && r.asset_url === assetUrl,
          )?.review as InspectedReview | undefined;
          let inspection = visual?.inspection;
          if (!inspection) {
            const sampled = await inspectRemoteMedia(
              assetUrl,
              rendered.sourceType,
            );
            inspection = {
              width: sampled.width!,
              height: sampled.height!,
              duration: sampled.duration,
            };
            if (process.env.VIDEO_VISUAL_QA_ENABLED === "true") {
              visual = {
                ...(await reviewVisualFrames({
                  frames: sampled.frames,
                  referenceUrl,
                  brief,
                })),
                inspection,
              };
              const { error: saveError } = await db
                .from("video_asset_reviews")
                .upsert(
                  {
                    generation_id: generationId,
                    user_id: row.user_id,
                    asset_id: assetId,
                    scene_index: scene.index,
                    asset_url: assetUrl,
                    review: visual,
                  },
                  { onConflict: "generation_id,asset_id" },
                );
              if (saveError)
                throw new Error("Asset review persistence failed.");
            }
          }
          report.checks = report.checks.filter(
            (c) =>
              c.id !== `resolution_${scene.index}` &&
              !(visual && c.id === `visual_${scene.index}`),
          );
          report.checks.push(
            check(
              `resolution_${scene.index}`,
              Math.min(inspection.width, inspection.height) >= 720,
              `Measured ${inspection.width}x${inspection.height}.`,
            ),
          );
          if (visual)
            report.checks.push(
              check(
                `visual_${scene.index}`,
                visual.status === "approved",
                `${visual.reviewedFrames} sampled frame(s) reviewed for anatomy, identity, artifacts/watermarks, crop and relevance. Motion is assessed only for multi-frame inputs; unseen frames are not certified.`,
              ),
            );
        } catch {
          report.checks.push(
            check(
              `video_inspection_available_${scene.index}`,
              false,
              "Configured video inspection/review failed; no approval.",
            ),
          );
        }
      }
      if (props.scenes.length > limit)
        report.checks.push(
          unverified(
            "media_budget",
            `Only the first ${limit} assets were eligible for inspection; remaining assets need review.`,
          ),
        );
    }
  } else {
    const result = input as LambdaRenderResult;
    report.checks = [
      check(
        "final_output",
        /^https:\/\//.test(result.outputUrl) &&
          Number.isFinite(result.outputSizeInBytes) &&
          (result.outputSizeInBytes ?? 0) > 0,
        "Completed render must have a nonempty HTTPS output.",
      ),
      ...measuredChecks(result.mastering, "video"),
      unverified(
        "final_perceptual_review",
        "Encoded loudness does not prove pronunciation, music intelligibility, transitions or unseen frame quality. Live review is required.",
      ),
    ];
  }
  report.status = reportStatus(report.checks);
  const { error: writeError } = await db
    .from("video_generations")
    .update({ [columns[stage]]: report })
    .eq("id", generationId);
  if (writeError)
    throw new Error(
      "Could not persist quality review; refusing to lose audit evidence.",
    );
  try {
    enforceQualityReport(report); // Save failed evidence before stopping; never silently buy replacement assets.
  } catch (error) {
    // An outage is not a verdict on the video: let the workflow retry the
    // review instead of failing the paid generation permanently.
    if (reviewWasUnavailable(report) && report.checks.every((c) => c.status !== "failed" || isAvailabilityCheck(c.id))) {
      throw retriableStepError(`${(error as Error).message} The reviewer was unavailable; retrying.`);
    }
    throw error;
  }
}
export const reviewScriptBeforeSynthesis = (
  generationId: string,
  script: VideoScriptPack,
) => runGate(generationId, "script", script);
export async function reviewBeforeRender(
  outName: string,
  props: MainVideoInputProps,
) {
  if (qaPolicy("pre_render").mode === "off") return;
  const match =
    /^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.mp4$/i.exec(
      outName,
    );
  if (!match)
    throw new Error("Quality review requires a generation UUID output name.");
  await runGate(match[1], "pre_render", props);
}
export const reviewBeforeComplete = (
  generationId: string,
  result: LambdaRenderResult,
) => runGate(generationId, "final", result);

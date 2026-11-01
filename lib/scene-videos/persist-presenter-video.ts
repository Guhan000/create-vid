import { uploadPublicVideoStream } from "@/lib/r2/upload-public-video";
import { withTransferWatchdog } from "@/lib/video-workflow/transfer-watchdog";
import {
  assertPresenterClipCoversSpeech,
  assertPresenterClipPlaybackPace,
  StreamingMp4Duration,
} from "@/lib/video-quality/mp4-duration";

/** Leave room for the streamed download + upload after a long presenter wait. */
export const PRESENTER_RESUME_RESERVE_MS = 180_000;
/** Hard cap for one take transfer (the executor step limit is 9.5 min). */
const PRESENTER_TRANSFER_MAX_MS = 480_000;

/** Store a generated presenter MP4 and validate its real video clock before publishing. */
export async function persistPresenterVideo(params: {
  sourceUrl: string;
  objectKey: string;
  label: string;
  speechDurationSeconds?: number | null;
  /** Expected clip length; null skips the pace check (the model sets the length). */
  targetDurationSeconds: number | null;
}): Promise<{ videoUrl: string; sourceDurationSeconds: number }> {
  // A whole 30–90s take is one large file: fail only if the transfer stalls.
  return withTransferWatchdog({ label: `${params.label} transfer`, maxMs: PRESENTER_TRANSFER_MAX_MS }, async ({ signal, touch }) => {
    const response = await fetch(params.sourceUrl, { signal });
    touch();
    if (!response.ok) {
      throw new Error(`Failed to download ${params.label} clip (${response.status} ${response.statusText}).`);
    }
    if (!response.body) throw new Error(`${params.label} returned an empty video body.`);

    const durationProbe = new StreamingMp4Duration();
    let sourceDurationSeconds = 0;
    const videoUrl = await uploadPublicVideoStream({
      objectKey: params.objectKey,
      body: response.body,
      onChunk: (chunk) => {
        touch();
        durationProbe.push(chunk);
      },
      beforeComplete: () => {
        sourceDurationSeconds = durationProbe.finish();
        assertPresenterClipCoversSpeech(sourceDurationSeconds, params.speechDurationSeconds);
        if (params.targetDurationSeconds !== null) {
          assertPresenterClipPlaybackPace(sourceDurationSeconds, params.targetDurationSeconds);
        }
      },
  });
  return { videoUrl, sourceDurationSeconds };
  });
}

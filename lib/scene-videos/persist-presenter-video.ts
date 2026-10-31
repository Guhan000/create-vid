import { uploadPublicVideoStream } from "@/lib/r2/upload-public-video";
import {
  assertPresenterClipCoversSpeech,
  assertPresenterClipPlaybackPace,
  StreamingMp4Duration,
} from "@/lib/video-quality/mp4-duration";

/** Leave room for the streamed download + upload after a long presenter wait. */
export const PRESENTER_RESUME_RESERVE_MS = 180_000;

/** Store a generated presenter MP4 and validate its real video clock before publishing. */
export async function persistPresenterVideo(params: {
  sourceUrl: string;
  objectKey: string;
  label: string;
  speechDurationSeconds?: number | null;
  /** Expected clip length; null skips the pace check (the model sets the length). */
  targetDurationSeconds: number | null;
}): Promise<{ videoUrl: string; sourceDurationSeconds: number }> {
  // Covers the whole streamed download, not just the response headers.
  const response = await fetch(params.sourceUrl, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) {
    throw new Error(`Failed to download ${params.label} clip (${response.status} ${response.statusText}).`);
  }
  if (!response.body) throw new Error(`${params.label} returned an empty video body.`);

  const durationProbe = new StreamingMp4Duration();
  let sourceDurationSeconds = 0;
  const videoUrl = await uploadPublicVideoStream({
    objectKey: params.objectKey,
    body: response.body,
    onChunk: (chunk) => durationProbe.push(chunk),
    beforeComplete: () => {
      sourceDurationSeconds = durationProbe.finish();
      assertPresenterClipCoversSpeech(sourceDurationSeconds, params.speechDurationSeconds);
      if (params.targetDurationSeconds !== null) {
        assertPresenterClipPlaybackPace(sourceDurationSeconds, params.targetDurationSeconds);
      }
    },
  });
  return { videoUrl, sourceDurationSeconds };
}

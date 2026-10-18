import { masteringServiceConfig } from "../audio-mastering/client";
import { readableStreamToBuffer } from "../elevenlabs/stream-to-buffer";
export type MediaInspection = {
  version: 1;
  duration: number;
  width: number | null;
  height: number | null;
  hasAudio: boolean;
  frames: string[];
  audio: {
    integratedLufs: number;
    truePeakDbtp: number;
    longestSilenceSeconds: number;
  } | null;
};
export async function inspectRemoteMedia(
  sourceUrl: string,
  kind: "audio" | "video" | "image",
): Promise<MediaInspection> {
  const { url, token } = masteringServiceConfig();
  const response = await fetch(`${url}/inspect`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sourceUrl, kind }),
    redirect: "error",
    signal: AbortSignal.timeout(240_000),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error("Media inspection unavailable.");
  }
  const result = JSON.parse(
    (await readableStreamToBuffer(response.body, 8 * 1024 * 1024)).toString(
      "utf8",
    ),
  ) as MediaInspection;
  if (
    result?.version !== 1 ||
    !Number.isFinite(result.duration) ||
    result.duration <= 0 ||
    result.duration > 600 ||
    typeof result.hasAudio !== "boolean" ||
    !Array.isArray(result.frames) ||
    (kind !== "audio" &&
      (result.frames.length !== (kind === "video" ? 8 : 1) ||
        !Number.isInteger(result.width) ||
        !Number.isInteger(result.height) ||
        (result.width ?? 0) <= 0 ||
        (result.height ?? 0) <= 0)) ||
    result.frames.some(
      (frame) =>
        typeof frame !== "string" ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(frame),
    ) ||
    (kind === "audio" &&
      (result.frames.length !== 0 ||
        (result.hasAudio &&
          (!result.audio ||
            ![
              result.audio.integratedLufs,
              result.audio.truePeakDbtp,
              result.audio.longestSilenceSeconds,
            ].every(Number.isFinite) ||
            result.audio.longestSilenceSeconds < 0))))
  )
    throw new Error("Invalid media inspection evidence.");
  return result;
}

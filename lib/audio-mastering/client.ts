import { readableStreamToBuffer } from "../elevenlabs/stream-to-buffer";
import { validateMasteringReport, type MasteringReport } from "./contract";

export function masteringEnabled(): boolean {
  return process.env.VIDEO_AUDIO_MASTERING_ENABLED === "true";
}
export function masteringServiceConfig() {
  const url = new URL(
    process.env.AUDIO_MASTERING_URL || "https://missing.invalid",
  );
  const token = process.env.AUDIO_MASTERING_TOKEN?.trim();
  if (
    !process.env.AUDIO_MASTERING_URL ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !token ||
    token.length < 32
  )
    throw new Error(
      "Configure a root HTTPS AUDIO_MASTERING_URL and a strong AUDIO_MASTERING_TOKEN before enabling mastering.",
    );
  return { url: url.origin, token };
}
/** Fail before paid synthesis if the configured mastering dependency is unavailable. */
export async function assertMasteringReady(): Promise<void> {
  if (!masteringEnabled()) return;
  const { url, token } = masteringServiceConfig();
  const response = await fetch(`${url}/ready`, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  await response.body?.cancel();
  if (!response.ok)
    throw new Error(`Audio mastering is not ready (HTTP ${response.status}).`);
}
export async function masterAudioBuffer(
  buffer: Buffer,
  kind: "voice" | "music",
): Promise<{ buffer: Buffer; report?: MasteringReport }> {
  if (!masteringEnabled()) return { buffer };
  const { url, token } = masteringServiceConfig();
  const response = await fetch(`${url}/audio/${kind}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "audio/mpeg",
    },
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(180_000),
    redirect: "error",
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`Audio mastering failed (HTTP ${response.status}).`);
  }
  let report: MasteringReport;
  try {
    report = validateMasteringReport(
      JSON.parse(response.headers.get("x-mastering-report") || "null"),
      kind,
    );
    if (!response.headers.get("content-type")?.includes("audio/mpeg"))
      throw new Error("Invalid mastered audio type.");
  } catch (error) {
    await response.body.cancel();
    throw error;
  }
  return { buffer: await readableStreamToBuffer(response.body), report };
}
export async function masterRenderedVideo(sourceUrl: string): Promise<{
  outputUrl: string;
  outKey: string;
  outputSizeInBytes: number;
  bucketName: string;
  mastering: MasteringReport;
} | null> {
  if (!masteringEnabled()) return null;
  const { url, token } = masteringServiceConfig();
  const response = await fetch(`${url}/video`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sourceUrl }),
    signal: AbortSignal.timeout(240_000),
    redirect: "error",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Video mastering failed (HTTP ${response.status}).`);
  }
  const raw = (await response.json()) as Record<string, unknown>;
  const mastering = validateMasteringReport(raw.mastering, "video");
  const base = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (
    !base ||
    typeof raw.outKey !== "string" ||
    !/^audio-mastering\/[a-f0-9]{64}\/master\.mp4$/.test(raw.outKey) ||
    raw.outputUrl !== `${base}/${raw.outKey}` ||
    raw.bucketName !== process.env.R2_BUCKET_NAME ||
    typeof raw.outputSizeInBytes !== "number" ||
    !Number.isSafeInteger(raw.outputSizeInBytes) ||
    raw.outputSizeInBytes <= 0
  )
    throw new Error("Invalid mastered video destination.");
  return {
    outputUrl: raw.outputUrl as string,
    outKey: raw.outKey,
    outputSizeInBytes: raw.outputSizeInBytes,
    bucketName: raw.bucketName as string,
    mastering,
  };
}

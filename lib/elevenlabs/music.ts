import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { assertMasteringReady } from "@/lib/audio-mastering/client";
import { providerHttpError } from "@/lib/video-workflow/errors";
import { readableStreamToBuffer } from "./stream-to-buffer";
import { musicModel } from "./model-routing";
import type { MusicCompositionPlan } from "@/lib/music/composition-plan";

export const ELEVEN_MUSIC_MODEL = "music_v1";
export const ELEVEN_MUSIC_OUTPUT_FORMAT = "mp3_44100_128" as const;

function clampMusicLengthMs(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0)
    throw new Error("Invalid music duration.");
  const durationMs = Math.round(durationSeconds * 1000);
  return Math.max(3000, Math.min(durationMs, 600000));
}

export async function composeBackgroundMusicToMp3(params: {
  prompt: string;
  durationSeconds: number;
  compositionPlan?: MusicCompositionPlan;
  modelId?: "music_v1" | "music_v2_5";
}): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for music generation.");
  }

  const durationMs = clampMusicLengthMs(params.durationSeconds);
  await assertMasteringReady();
  const modelId = params.modelId ?? musicModel();
  if (modelId === "music_v2_5") {
    // The installed SDK predates chunk-based plans; use the documented wire schema.
    const response = await fetch(
      `https://api.elevenlabs.io/v1/music?output_format=${ELEVEN_MUSIC_OUTPUT_FORMAT}`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(180_000),
        body: JSON.stringify({
          model_id: modelId,
          store_for_inpainting: false,
          ...(params.compositionPlan
            ? { composition_plan: params.compositionPlan }
            : {
                prompt: params.prompt,
                music_length_ms: durationMs,
                force_instrumental: true,
              }),
        }),
      },
    );
    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => "");
      throw providerHttpError({
        provider: "elevenlabs-music",
        status: response.status,
        headers: response.headers,
        message: `ElevenLabs music failed (HTTP ${response.status})${detail ? `: ${detail.slice(0, 300)}` : "."}`,
      });
    }
    if (!response.headers.get("content-type")?.includes("audio/"))
      throw new Error("Music provider returned non-audio content.");
    return readableStreamToBuffer(response.body, 20 * 1024 * 1024);
  }
  if (params.compositionPlan)
    throw new Error("Chunk composition plans require music_v2_5.");
  const client = new ElevenLabsClient({ apiKey, timeoutInSeconds: 180, maxRetries: 1 });
  const stream = await client.music.compose({
    prompt: params.prompt,
    musicLengthMs: durationMs,
    modelId: ELEVEN_MUSIC_MODEL,
    outputFormat: ELEVEN_MUSIC_OUTPUT_FORMAT,
    forceInstrumental: true,
    storeForInpainting: false,
    signWithC2Pa: false,
  });

  return readableStreamToBuffer(stream);
}

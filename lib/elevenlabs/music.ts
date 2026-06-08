import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { readableStreamToBuffer } from "./stream-to-buffer";

export const ELEVEN_MUSIC_MODEL = "music_v1";
export const ELEVEN_MUSIC_OUTPUT_FORMAT = "mp3_44100_128" as const;

function clampMusicLengthMs(durationSeconds: number): number {
  const durationMs = Math.round(durationSeconds * 1000);
  return Math.max(3000, Math.min(durationMs, 600000));
}

export async function composeBackgroundMusicToMp3(params: {
  prompt: string;
  durationSeconds: number;
}): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for music generation.");
  }

  const client = new ElevenLabsClient({ apiKey });
  const stream = await client.music.compose({
    prompt: params.prompt,
    musicLengthMs: clampMusicLengthMs(params.durationSeconds),
    modelId: ELEVEN_MUSIC_MODEL,
    outputFormat: ELEVEN_MUSIC_OUTPUT_FORMAT,
    forceInstrumental: true,
    storeForInpainting: false,
    signWithC2Pa: false,
  });

  return readableStreamToBuffer(stream);
}

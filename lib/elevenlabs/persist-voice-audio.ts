import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicMp3 } from "@/lib/r2/upload-public-mp3";

export type PersistedVoiceAudio = {
  audioUrl: string;
  audioObjectKey: string;
  audioMp3Base64: null;
};

/**
 * Uploads narration MP3 to Cloudflare R2 (S3 API) and returns a public URL for
 * downstream steps. The key is deterministic per generation, so retries
 * overwrite the same object rather than littering the bucket with orphans.
 */
export async function persistVoiceMp3(params: {
  userId: string;
  generationId: string;
  buffer: Buffer;
  filename?: string;
}): Promise<PersistedVoiceAudio> {
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: params.filename ?? "voiceover.mp3",
  });
  const audioUrl = await uploadPublicMp3({
    objectKey,
    body: params.buffer,
  });
  return { audioUrl, audioObjectKey: objectKey, audioMp3Base64: null };
}

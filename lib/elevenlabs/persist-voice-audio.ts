import { buildGenerationAssetKey, contentVersion, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicMp3 } from "@/lib/r2/upload-public-mp3";
import { masterAudioBuffer } from "@/lib/audio-mastering/client";

export type PersistedVoiceAudio = {
  audioUrl: string;
  audioObjectKey: string;
  audioMp3Base64: null;
  mastering?: import("@/lib/audio-mastering/contract").MasteringReport;
};

/**
 * Uploads narration MP3 to Cloudflare R2 (S3 API) and returns a public URL for
 * downstream steps. The key carries a content hash: a retry with different
 * audio gets a new URL, so cached copies can never disagree with captions.
 */
export async function persistVoiceMp3(params: {
  userId: string;
  generationId: string;
  buffer: Buffer;
  filename?: string;
}): Promise<PersistedVoiceAudio> {
  const mastered = await masterAudioBuffer(params.buffer, "voice");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(
      params.filename ?? "voiceover.mp3",
      await contentVersion(mastered.buffer),
    ),
  });
  const audioUrl = await uploadPublicMp3({
    objectKey,
    body: mastered.buffer,
  });
  return {
    audioUrl,
    audioObjectKey: objectKey,
    audioMp3Base64: null,
    mastering: mastered.report,
  };
}

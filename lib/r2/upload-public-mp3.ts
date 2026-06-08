import { uploadPublicAudio } from "./upload-public-audio";

/**
 * Upload MP3 bytes to R2 and return a public URL (bucket must allow public reads for that URL host).
 */
export async function uploadPublicMp3(params: {
  objectKey: string;
  body: Buffer;
}): Promise<string> {
  return uploadPublicAudio({
    objectKey: params.objectKey,
    body: params.body,
    contentType: "audio/mpeg",
  });
}

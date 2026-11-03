import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  PutObjectCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getR2S3Client } from "./client";
import { publicObjectUrl } from "./public-url";

// R2's minimum (fixed) part size: each streamed clip holds at most one part in
// executor memory, which matters when many steps share one 128 MB isolate.
const VIDEO_PART_BYTES = 5 * 1024 * 1024;

function videoUploadConfig(): { bucket: string; publicBase: string } {
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!bucket) throw new Error("Missing R2_BUCKET_NAME.");
  if (!publicBase) throw new Error("Missing R2_PUBLIC_BASE_URL.");
  return { bucket, publicBase };
}

export async function uploadPublicVideo(params: {
  objectKey: string;
  body: Buffer;
  contentType: "video/mp4";
  metadata?: Record<string, string>;
}): Promise<string> {
  const { bucket, publicBase } = videoUploadConfig();

  const client = getR2S3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.objectKey,
      Body: params.body,
      ContentType: params.contentType,
      Metadata: params.metadata,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return publicObjectUrl(publicBase, params.objectKey);
}

/** Upload an unknown-length provider MP4 without buffering the full video in a Worker. */
export async function uploadPublicVideoStream(params: {
  objectKey: string;
  body: ReadableStream<Uint8Array>;
  onChunk?: (chunk: Uint8Array) => void;
  beforeComplete?: () => void;
  /**
   * Stored HTTP Content-Disposition, e.g. `attachment; filename="clip.mp4"`:
   * a finished video the user downloads straight from the media domain
   * (browsers ignore `<a download>` cross-origin). Players ignore it.
   */
  contentDisposition?: string;
}): Promise<string> {
  const { bucket, publicBase } = videoUploadConfig();
  const client = getR2S3Client();
  const reader = params.body.getReader();
  let uploadId: string | undefined;
  let part: Buffer | null = null;
  let partBytes = 0;
  let totalBytes = 0;
  const completedParts: { ETag: string; PartNumber: number }[] = [];

  async function uploadPart(): Promise<void> {
    if (!part || partBytes === 0 || !uploadId) return;
    const partNumber = completedParts.length + 1;
    const uploaded = await client.send(new UploadPartCommand({
      Bucket: bucket,
      Key: params.objectKey,
      UploadId: uploadId,
      PartNumber: partNumber,
      Body: part.subarray(0, partBytes),
    }));
    if (!uploaded.ETag) throw new Error(`R2 video upload part ${partNumber} has no ETag.`);
    completedParts.push({ ETag: uploaded.ETag, PartNumber: partNumber });
    part = null;
    partBytes = 0;
  }

  try {
    const created = await client.send(new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: params.objectKey,
      ContentType: "video/mp4",
      CacheControl: "public, max-age=31536000, immutable",
      ...(params.contentDisposition ? { ContentDisposition: params.contentDisposition } : {}),
    }));
    if (!created.UploadId) throw new Error("R2 did not create a video multipart upload.");
    uploadId = created.UploadId;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      params.onChunk?.(value);
      totalBytes += value.byteLength;
      let offset = 0;
      while (offset < value.byteLength) {
        part ??= Buffer.allocUnsafe(VIDEO_PART_BYTES);
        const take = Math.min(VIDEO_PART_BYTES - partBytes, value.byteLength - offset);
        part.set(value.subarray(offset, offset + take), partBytes);
        partBytes += take;
        offset += take;
        if (partBytes === VIDEO_PART_BYTES) await uploadPart();
      }
    }
    if (totalBytes === 0) throw new Error("Provider returned an empty video body.");
    params.beforeComplete?.();
    await uploadPart();
    await client.send(new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: params.objectKey,
      UploadId: uploadId,
      MultipartUpload: { Parts: completedParts },
    }));
    return publicObjectUrl(publicBase, params.objectKey);
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (uploadId) {
      await client.send(new AbortMultipartUploadCommand({
        Bucket: bucket, Key: params.objectKey, UploadId: uploadId,
      })).catch((abortError: unknown) => {
        console.error("R2 video multipart abort failed", {
          objectKey: params.objectKey,
          message: abortError instanceof Error ? abortError.message : String(abortError),
        });
      });
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
}

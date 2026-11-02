import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { getR2S3Client } from "@/lib/r2/client";
import { publicObjectUrl } from "@/lib/r2/public-url";
import type { AiImageRef } from "@/lib/ai-media/images";
import { isOwnReferenceKey } from "./keys";
import { REFERENCE_MAX_BYTES } from "./image-check";

/**
 * Server-side gate for images a create action receives, run BEFORE any credit
 * is charged: each key must be one of the caller's own uploads
 * (`references/{userId}/{uuid}.{ext}`) and must exist in R2 as a stored image.
 * URLs from the browser are never trusted; they are rebuilt from the key.
 */
export async function resolveUserImages<T extends AiImageRef>(
  userId: string,
  images: readonly T[],
): Promise<{ ok: true; images: T[] } | { ok: false; error: string }> {
  if (!images.length) return { ok: true, images: [] };
  for (const image of images) {
    if (!isOwnReferenceKey(userId, image.objectKey)) {
      return { ok: false, error: "One of your images couldn't be verified. Remove it and upload it again." };
    }
  }
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!bucket || !publicBase) throw new Error("R2 is not configured for image references.");
  const client = getR2S3Client();
  const checked = await Promise.all(images.map(async (image) => {
    try {
      const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: image.objectKey }));
      const type = head.ContentType ?? "";
      const size = head.ContentLength ?? 0;
      return /^image\/(png|jpeg|webp)$/.test(type) && size > 0 && size <= REFERENCE_MAX_BYTES;
    } catch {
      return false;
    }
  }));
  if (checked.some((ok) => !ok)) {
    return { ok: false, error: "One of your images is missing or expired. Remove it and upload it again." };
  }
  return { ok: true, images: images.map((image) => ({ ...image, url: publicObjectUrl(publicBase, image.objectKey) })) };
}

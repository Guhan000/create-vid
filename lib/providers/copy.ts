/**
 * Copies a provider's output into our R2 bucket by streaming, never holding a
 * whole video in memory (the executor 128 MB lesson). With a Content-Length
 * the body streams straight into one put; without one it goes up as a
 * multipart upload in 10 MiB parts.
 */
import type { FetchLike } from "./types";

export type CopyOutput = (input: { url: string; key: string; contentType: string }) => Promise<{ bytes: number | null }>;
/** Stores media we already hold (audio bytes, or a response being streamed) in R2. */
export type SaveMedia = (input: { body: Response | Uint8Array; key: string; contentType: string }) => Promise<{ bytes: number | null }>;

export class CopyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CopyError";
  }
}

type PutOptions = { httpMetadata?: { contentType?: string; cacheControl?: string } };
type MultipartLike = {
  uploadPart(partNumber: number, value: Uint8Array): Promise<{ partNumber: number; etag: string }>;
  complete(parts: { partNumber: number; etag: string }[]): Promise<unknown>;
  abort(): Promise<void>;
};
/** The R2 bucket methods this needs (structural, so the app build needs no Workers types). */
export type BucketLike = {
  put(key: string, value: ReadableStream | Uint8Array, options?: PutOptions): Promise<unknown>;
  createMultipartUpload(key: string, options?: PutOptions): Promise<MultipartLike>;
};

const PART_BYTES = 10 * 1024 * 1024;

export function r2Copier(bucket: BucketLike, fetchImpl: FetchLike = (input, init) => fetch(input, init)): CopyOutput {
  const save = r2Saver(bucket);
  return async ({ url, key, contentType }) => {
    const res = await fetchImpl(url, { cache: "no-store" } as RequestInit);
    if (!res.ok || !res.body) throw new CopyError(`Could not download provider output (HTTP ${res.status}).`, res.status);
    return save({ body: res, key, contentType });
  };
}

export function r2Saver(bucket: BucketLike): SaveMedia {
  return async ({ body, key, contentType }) => {
    const httpMetadata = { contentType, cacheControl: "public, max-age=31536000, immutable" };
    if (body instanceof Uint8Array) {
      if (!body.byteLength) throw new CopyError("The output was empty.", 502);
      await bucket.put(key, body, { httpMetadata });
      return { bytes: body.byteLength };
    }
    const res = body;
    if (!res.body) throw new CopyError("The output was empty.", 502);
    const length = Number(res.headers.get("content-length"));
    if (Number.isFinite(length) && length > 0) {
      await bucket.put(key, res.body, { httpMetadata });
      return { bytes: length };
    }
    // R2 needs every part but the last to be the same size: cut exact 10 MiB parts.
    const upload = await bucket.createMultipartUpload(key, { httpMetadata });
    const parts: { partNumber: number; etag: string }[] = [];
    const reader = res.body.getReader();
    let part = new Uint8Array(PART_BYTES);
    let filled = 0;
    let total = 0;
    const send = async (bytes: Uint8Array) => {
      parts.push(await upload.uploadPart(parts.length + 1, bytes));
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        let offset = 0;
        while (offset < value.byteLength) {
          const take = Math.min(PART_BYTES - filled, value.byteLength - offset);
          part.set(value.subarray(offset, offset + take), filled);
          filled += take;
          offset += take;
          if (filled === PART_BYTES) {
            await send(part);
            part = new Uint8Array(PART_BYTES);
            filled = 0;
          }
        }
      }
      if (filled) await send(part.slice(0, filled));
      if (!parts.length) throw new CopyError("Provider output was empty.", 502);
      await upload.complete(parts);
      return { bytes: total };
    } catch (err) {
      await upload.abort().catch(() => {});
      throw err;
    }
  };
}

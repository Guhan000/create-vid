/**
 * Build R2 object keys for a video generation. Every asset for one generation
 * lives under `generations/{userId}/{generationId}/...` so the DB row id and
 * the storage prefix line up — easy to clean up, easy to debug.
 */
export function buildGenerationAssetKey(params: {
  userId: string;
  generationId: string;
  filename: string;
}): string {
  return `generations/${params.userId}/${params.generationId}/${params.filename}`;
}

/**
 * Public assets are served with year-long immutable caching, so a retry must
 * never overwrite an existing key with different bytes. Insert a version
 * (provider prediction id or content hash) before the extension instead.
 */
export function versionedFilename(filename: string, version: string): string {
  const safe = version.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
  if (!safe) return filename;
  const dot = filename.lastIndexOf(".");
  return dot > 0
    ? `${filename.slice(0, dot)}-${safe}${filename.slice(dot)}`
    : `${filename}-${safe}`;
}

/** Short SHA-256 of the uploaded bytes; identical retries reuse one key. */
export async function contentVersion(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
}

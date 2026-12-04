import { publicObjectUrl } from "@/lib/r2/public-url";

/** Public R2 URL for a stored object key, or null when the key or base URL is missing. */
export function r2PublicUrl(key: string | null | undefined): string | null {
  const base = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  return base ? publicObjectUrl(base, key) : null;
}

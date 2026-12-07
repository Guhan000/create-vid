/**
 * Clip thumbnails for the editor (R4 · E-D9): one frame of a video on the
 * media host, cut by Cloudflare Media Transformations (already on for the
 * media host, see lib/engine/chain.ts) and cached by the CDN. Pure and
 * browser-safe. A still is its own thumbnail; a preview fixture has none.
 */
import type { EdlClip } from "../engine/edl-types";

export function frameUrl(src: string, atSeconds: number, width = 160, height?: number): string | null {
  let u: URL;
  try {
    u = new URL(src);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const path = u.pathname.replace(/^\/+/, "");
  if (!path || path.startsWith("cdn-cgi/")) return null;
  const t = Math.max(0, Math.round(atSeconds * 10) / 10).toFixed(1);
  return `${u.origin}/cdn-cgi/media/mode=frame,time=${t}s,width=${width}${height ? `,height=${height}` : ""},fit=cover,format=jpg/${path}`;
}

/** `count` thumbnails spread over a clip (a filmstrip). Stills repeat their picture. */
export function filmstrip(clip: Pick<EdlClip, "src" | "kind" | "trimStart" | "seconds" | "sourceSeconds" | "loop">, count: number, width = 120): string[] {
  if (!clip.src || clip.src.startsWith("static:")) return [];
  if (clip.kind === "image") return Array.from({ length: Math.max(1, count) }, () => clip.src!);
  const n = Math.max(1, Math.min(12, count));
  const span = clip.loop && clip.sourceSeconds ? Math.min(clip.seconds, clip.sourceSeconds) : clip.seconds;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const at = clip.trimStart + (span * (i + 0.5)) / n;
    const url = frameUrl(clip.src, clip.sourceSeconds ? Math.min(at, Math.max(0, clip.sourceSeconds - 0.1)) : at, width);
    if (url) out.push(url);
  }
  return out;
}

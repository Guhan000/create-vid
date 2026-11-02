/** Download helpers shared by the download route and Projects (pure). */

/** Same-origin download URL for a finished video (served with an attachment header). */
export function videoDownloadPath(generationId: string): string {
  return `/api/videos/${encodeURIComponent(generationId)}/download`;
}

/** "My Film: Part 2!" → "my-film-part-2-1a2b3c4d.mp4" (ASCII; header-safe). */
export function downloadFilename(title: string | null, id: string): string {
  const base = (title ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60) || "creatvid";
  return `${base}-${id.slice(0, 8)}.mp4`;
}

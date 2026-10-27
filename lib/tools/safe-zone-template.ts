import { FRAME, SAFE_ZONES, safeRectForView, zonesForView, type SafeViewId } from "@/lib/content/video-specs";

// Draws the downloadable safe zone template: a transparent 1080x1920 PNG with
// the covered bands shaded and the clear area outlined, to lay over a clip in
// CapCut, Premiere or Resolve. Runs in the browser; nothing is uploaded.

const SHADE = "rgba(255, 77, 77, 0.32)";
const EDGE = "rgba(255, 255, 255, 0.85)";
const SAFE_LINE = "rgba(229, 184, 58, 0.95)";
const TEXT = "rgba(255, 255, 255, 0.92)";

const VIEW_NAMES: Record<SafeViewId, string> = {
  tiktok: SAFE_ZONES.tiktok.name,
  instagram: SAFE_ZONES.instagram.name,
  youtube: SAFE_ZONES.youtube.name,
  all: "TikTok + Reels + Shorts",
};

export function templateFileName(view: SafeViewId): string {
  return `safe-zone-${view === "all" ? "tiktok-reels-shorts" : view}-1080x1920.png`;
}

export function drawSafeZoneTemplate(view: SafeViewId): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = FRAME.w;
  canvas.height = FRAME.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = SHADE;
  for (const z of zonesForView(view)) ctx.fillRect(z.x, z.y, z.w, z.h);

  // Clear area: a solid outline plus its size, so the template documents itself.
  const s = safeRectForView(view);
  ctx.strokeStyle = SAFE_LINE;
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4);
  ctx.setLineDash([]);

  ctx.font = "600 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillStyle = TEXT;
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = 6;
  ctx.fillText(`${VIEW_NAMES[view]} safe zone`, s.x + 20, s.y + 20);
  ctx.font = "500 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`${Math.round(s.w)} × ${Math.round(s.h)} clear from (${Math.round(s.x)}, ${Math.round(s.y)})`, s.x + 20, s.y + 60);

  // Label each band with its depth in pixels.
  ctx.font = "600 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const z of zonesForView(view)) {
    if (z.kind === "left" || z.kind === "right") continue;
    const depth = z.kind === "buttons" ? `${Math.round(z.w)} px` : `${Math.round(z.h)} px`;
    if (z.kind === "buttons") {
      ctx.save();
      ctx.translate(z.x + z.w / 2, z.y + z.h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${z.label} · ${depth}`, 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(`${z.label} · ${depth}`, FRAME.w / 2, z.y + z.h / 2);
    }
  }
  ctx.shadowBlur = 0;

  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, FRAME.w - 2, FRAME.h - 2);
  return canvas;
}

export async function downloadSafeZoneTemplate(view: SafeViewId): Promise<void> {
  const canvas = drawSafeZoneTemplate(view);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = templateFileName(view);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

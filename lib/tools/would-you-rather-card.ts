import { WYR_CARD, WYR_COLORS, WYR_FONT, wyrOption, type WyrQuestion } from "@/lib/content/would-you-rather";

// Draws the downloadable "would you rather" card: an opaque 1080x1920 PNG,
// the first option on the top half and the second on the bottom, with every
// word inside the area TikTok, Reels and Shorts leave clear (WYR_CARD). Runs in
// the browser; nothing is uploaded.

const LABEL = "WOULD YOU RATHER";

/** The page's display font as loaded by next/font, with a safe fallback. */
function displayFamily(): string {
  const loaded = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk").trim();
  return loaded ? `${loaded}, "Space Grotesk", system-ui, sans-serif` : `"Space Grotesk", system-ui, sans-serif`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest size from WYR_FONT.max down at which the text fits its box, wrapped. */
function fitText(ctx: CanvasRenderingContext2D, text: string, family: string, box: { w: number; h: number }): { size: number; lines: string[] } {
  for (let size: number = WYR_FONT.max; size >= WYR_FONT.min; size -= WYR_FONT.step) {
    ctx.font = `700 ${size}px ${family}`;
    const lines = wrap(ctx, text, box.w);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (lines.length * size * WYR_FONT.lineHeight <= box.h && widest <= box.w) return { size, lines };
  }
  ctx.font = `700 ${WYR_FONT.min}px ${family}`;
  return { size: WYR_FONT.min, lines: wrap(ctx, text, box.w) };
}

function drawBlock(ctx: CanvasRenderingContext2D, text: string, family: string, box: { x: number; y: number; w: number; h: number }, cx: number): void {
  const { size, lines } = fitText(ctx, text, family, box);
  const lineHeight = size * WYR_FONT.lineHeight;
  const top = box.y + (box.h - lines.length * lineHeight) / 2 + lineHeight / 2;
  ctx.font = `700 ${size}px ${family}`;
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  lines.forEach((l, i) => ctx.fillText(l, cx, top + i * lineHeight));
  ctx.shadowColor = "transparent";
}

export async function drawWyrCard(q: WyrQuestion): Promise<HTMLCanvasElement> {
  const { frame, seam, cx, a, b, label, orRadius } = WYR_CARD;
  const family = displayFamily();
  // The font may not be in use yet on the page; wait for the bold weight.
  try {
    await document.fonts.load(`700 64px ${family}`);
  } catch {
    // Falls back to the system sans.
  }

  const canvas = document.createElement("canvas");
  canvas.width = frame.w;
  canvas.height = frame.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = WYR_COLORS.a;
  ctx.fillRect(0, 0, frame.w, seam);
  ctx.fillStyle = WYR_COLORS.b;
  ctx.fillRect(0, seam, frame.w, frame.h - seam);

  // Label pill at the top of the safe area.
  ctx.font = `700 38px ${family}`;
  const labelWidth = ctx.measureText(LABEL).width + 72;
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.roundRect(cx - labelWidth / 2, label.y, labelWidth, label.h, label.h / 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(LABEL, cx, label.y + label.h / 2 + 1);

  drawBlock(ctx, wyrOption(q.a), family, a, cx);
  drawBlock(ctx, wyrOption(q.b), family, b, cx);

  // OR badge on the seam.
  ctx.fillStyle = WYR_COLORS.or;
  ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(cx, seam, orRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = WYR_COLORS.orInk;
  ctx.font = `700 48px ${family}`;
  ctx.fillText("OR", cx, seam + 2);

  return canvas;
}

export async function wyrCardBlob(q: WyrQuestion): Promise<Blob | null> {
  const canvas = await drawWyrCard(q);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

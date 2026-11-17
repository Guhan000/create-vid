// Aspect ratio math and reference data for /tools/aspect-ratio-calculator
// (and the /blog/horizontal-to-vertical-video post, which embeds it).
// Pure functions only: the tool runs entirely in the browser.
//
// Platform shapes are the ones each company publishes: 9:16 at 1080 × 1920
// for TikTok, Reels and Shorts (lib/content/video-specs.ts, B29), 4:5 at
// 1080 × 1350 for Instagram feed portrait, 2:3 at 1000 × 1500 for Pinterest
// standard pins, 16:9 for YouTube's player. Resolution names are the
// standard ones (ITU-R BT.709 HD, BT.2020 UHD, DCI for cinema 4K).
// Checked 2026-11-17.

export const RATIOS_CHECKED = "2026-11-17";

export type RatioPreset = {
  id: string;
  /** "9:16" */
  label: string;
  w: number;
  h: number;
  /** A typical delivery size in this shape. */
  size: { w: number; h: number };
  use: string;
};

/** The shapes people actually export to, most asked-for first. */
export const RATIO_PRESETS: RatioPreset[] = [
  { id: "9:16", label: "9:16", w: 9, h: 16, size: { w: 1080, h: 1920 }, use: "TikTok, Reels, Shorts, Stories" },
  { id: "16:9", label: "16:9", w: 16, h: 9, size: { w: 1920, h: 1080 }, use: "YouTube, TVs, laptops" },
  { id: "4:5", label: "4:5", w: 4, h: 5, size: { w: 1080, h: 1350 }, use: "Instagram and Facebook feed" },
  { id: "1:1", label: "1:1", w: 1, h: 1, size: { w: 1080, h: 1080 }, use: "Square feed posts" },
  { id: "4:3", label: "4:3", w: 4, h: 3, size: { w: 1440, h: 1080 }, use: "Classic TV, iPad, older cameras" },
  { id: "3:4", label: "3:4", w: 3, h: 4, size: { w: 1080, h: 1440 }, use: "Instagram profile grid tile" },
  { id: "2:3", label: "2:3", w: 2, h: 3, size: { w: 1000, h: 1500 }, use: "Pinterest standard pin" },
  { id: "21:9", label: "21:9", w: 64, h: 27, size: { w: 2560, h: 1080 }, use: "Ultrawide monitors (really 64:27)" },
];

/** Named shapes used to recognize a size ("1366 × 768 is 16:9, rounded"). */
const NAMED: { label: string; value: number }[] = [
  { label: "9:16", value: 9 / 16 },
  { label: "2:3", value: 2 / 3 },
  { label: "3:4", value: 3 / 4 },
  { label: "4:5", value: 4 / 5 },
  { label: "1:1", value: 1 },
  { label: "5:4", value: 5 / 4 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:2", value: 3 / 2 },
  { label: "16:10", value: 16 / 10 },
  { label: "16:9", value: 16 / 9 },
  { label: "1.85:1", value: 1.85 },
  { label: "1.90:1", value: 256 / 135 },
  { label: "2:1", value: 2 },
  { label: "21:9", value: 64 / 27 },
  { label: "2.39:1", value: 2.39 },
];

/** Common resolutions, grouped by shape, for the reference table. */
export const RESOLUTIONS: { shape: string; rows: { name: string; w: number; h: number; note?: string }[] }[] = [
  {
    shape: "16:9",
    rows: [
      { name: "720p HD", w: 1280, h: 720 },
      { name: "1080p Full HD", w: 1920, h: 1080 },
      { name: "1440p QHD", w: 2560, h: 1440 },
      { name: "4K UHD", w: 3840, h: 2160 },
    ],
  },
  {
    shape: "9:16",
    rows: [
      { name: "720p vertical", w: 720, h: 1280 },
      { name: "1080p vertical", w: 1080, h: 1920, note: "TikTok, Reels, Shorts upload size" },
      { name: "4K vertical", w: 2160, h: 3840 },
    ],
  },
  {
    shape: "Other",
    rows: [
      { name: "Instagram portrait", w: 1080, h: 1350 },
      { name: "Square", w: 1080, h: 1080 },
      { name: "Classic 4:3", w: 1440, h: 1080 },
      { name: "Ultrawide 1080p", w: 2560, h: 1080, note: "Sold as 21:9, exactly 64:27" },
      { name: "Ultrawide 1440p", w: 3440, h: 1440, note: "Sold as 21:9, exactly 43:18" },
      { name: "DCI 4K (cinema)", w: 4096, h: 2160, note: "About 1.90:1, wider than 16:9" },
    ],
  },
];

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** 1920 × 1080 → { w: 16, h: 9 }. */
export function simplify(w: number, h: number): { w: number; h: number } {
  const g = gcd(w, h);
  return { w: Math.round(w) / g, h: Math.round(h) / g };
}

/** "1.78:1" for wide shapes, "0.56:1" for tall ones. */
export function decimalRatio(w: number, h: number): string {
  return `${(w / h).toFixed(2)}:1`;
}

/** The named shape closest to w:h, and how far off it is (0.004 = 0.4%). */
export function nearestNamed(w: number, h: number): { label: string; off: number } {
  const r = w / h;
  let best = NAMED[0];
  for (const k of NAMED) if (Math.abs(Math.log(r / k.value)) < Math.abs(Math.log(r / best.value))) best = k;
  return { label: best.label, off: Math.abs(r / best.value - 1) };
}

export function orientation(w: number, h: number): "landscape" | "portrait" | "square" {
  return w === h ? "square" : w > h ? "landscape" : "portrait";
}

/** H.264/H.265 in 4:2:0 color need even dimensions. */
export function even(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

/** The other side of a size that keeps rw:rh. */
export function solveHeight(width: number, rw: number, rh: number): number {
  return (width * rh) / rw;
}
export function solveWidth(height: number, rw: number, rh: number): number {
  return (height * rw) / rh;
}

export type Size = { w: number; h: number };

/**
 * Cutting a target-shaped window out of the source. `pos` is 0–1: where the
 * window sits along the axis being cut (0.5 = centered).
 */
export function cropPlan(src: Size, target: Size, pos = 0.5): {
  crop: Size & { x: number; y: number };
  /** Share of the source picture that survives (0–1). */
  kept: number;
  /** Scale from the crop to the target size: above 1 means upscaling. */
  scale: number;
  axis: "x" | "y" | "none";
} {
  const srcR = src.w / src.h;
  const tR = target.w / target.h;
  let cw = src.w;
  let ch = src.h;
  let axis: "x" | "y" | "none" = "none";
  if (Math.abs(srcR - tR) / tR > 0.001) {
    if (srcR > tR) {
      cw = Math.min(src.w, even(src.h * tR));
      axis = "x";
    } else {
      ch = Math.min(src.h, even(src.w / tR));
      axis = "y";
    }
  }
  const p = Math.min(1, Math.max(0, pos));
  // Even offsets keep the chroma planes aligned in 4:2:0 video.
  const x = axis === "x" ? Math.floor(((src.w - cw) * p) / 2) * 2 : 0;
  const y = axis === "y" ? Math.floor(((src.h - ch) * p) / 2) * 2 : 0;
  return { crop: { w: cw, h: ch, x, y }, kept: (cw * ch) / (src.w * src.h), scale: target.w / cw, axis };
}

/** Fitting the whole source inside the target, with bars (or a blurred fill) around it. */
export function fitPlan(src: Size, target: Size): {
  fg: Size;
  /** Bar thickness on each side: top and bottom when `axis` is "y", left and right when "x". */
  bar: number;
  axis: "x" | "y" | "none";
  /** Share of the target frame the picture covers (0–1). */
  screen: number;
  scale: number;
} {
  const srcR = src.w / src.h;
  const tR = target.w / target.h;
  if (Math.abs(srcR - tR) / tR <= 0.001) return { fg: { ...target }, bar: 0, axis: "none", screen: 1, scale: target.w / src.w };
  if (srcR > tR) {
    const fg = { w: target.w, h: even((target.w * src.h) / src.w) };
    return { fg, bar: (target.h - fg.h) / 2, axis: "y", screen: (fg.w * fg.h) / (target.w * target.h), scale: target.w / src.w };
  }
  const fg = { w: even((target.h * src.w) / src.h), h: target.h };
  return { fg, bar: (target.w - fg.w) / 2, axis: "x", screen: (fg.w * fg.h) / (target.w * target.h), scale: target.h / src.h };
}

const ENCODE = "-c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -c:a copy";

/** ffmpeg commands for each method, with the numbers filled in. Tested with ffmpeg 6. */
export function ffmpegCommands(src: Size, target: Size, pos = 0.5): { crop: string; bars: string; blur: string } {
  const { crop } = cropPlan(src, target, pos);
  const T = `${target.w}:${target.h}`;
  return {
    crop: `ffmpeg -i input.mp4 -vf "crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=${T},setsar=1" ${ENCODE} output.mp4`,
    bars: `ffmpeg -i input.mp4 -vf "scale=${T}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${T}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1" ${ENCODE} output.mp4`,
    blur: `ffmpeg -i input.mp4 -filter_complex "[0:v]split=2[a][b];[a]scale=${T}:force_original_aspect_ratio=increase,crop=${T},boxblur=20:2[bg];[b]scale=${T}:force_original_aspect_ratio=decrease:force_divisible_by=2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1" ${ENCODE} output.mp4`,
  };
}

/** "1,920" */
export function fmt(n: number, digits = 0): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** "31.6%" */
export function pct(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

/** Reads "1920x1080", "1920 × 1080", "1920 by 1080". */
export function parseSize(text: string): Size | null {
  const m = text.match(/(\d{2,5})\s*(?:x|×|by|\*|:)\s*(\d{2,5})/i);
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? { w, h } : null;
}

export function presetById(id: string): RatioPreset | undefined {
  return RATIO_PRESETS.find((p) => p.id === id);
}

import { RULES as TIKTOK_RULES } from "./tiktok-pay";

// Vertical video specs and safe zones for TikTok, Instagram Reels and YouTube
// Shorts. Shared by the safe zone checker (/tools/safe-zone-checker), the
// "vertical video size" post and their motion graphics, so the numbers can't
// drift apart.
//
// Safe zones are the only ones the three companies publish, and all three are
// for ads (organic posts sit in the same feed under the same buttons):
//  - TikTok: the "In-Feed - Standard Version LTR" file on the Auction In-Feed
//    Ads help page, drawn on a 720x1280 frame (160 top, 440 bottom, 80 each
//    side, a 120-wide button column 720 up from the bottom). Scaled x1.5 here.
//  - Instagram: Meta's Reels ads guide, "at least 14% of the top, 35% of the
//    bottom, and 6% on each side". Rounded to whole pixels on 1080x1920.
//  - YouTube: Google's vertical safe-zone overlay PNG (1080x1920) from "About
//    video ad specs", measured: clear from x 48-888, y 288-1248.
// Specs were copied from each page on SPECS_CHECKED. Re-check every quarter
// and when an app announces a length or layout change, then bump the date and
// the post's updatedAt.

export const SPECS_CHECKED = "2026-10-27";

/** Every rectangle below is in pixels on a 1080x1920 frame. */
export const FRAME = { w: 1080, h: 1920 } as const;

export type Rect = { x: number; y: number; w: number; h: number };

export type SafePlatformId = "tiktok" | "instagram" | "youtube";
export type SafeViewId = SafePlatformId | "all";

/** What the platforms draw over each band. Generic on purpose: layouts change, the bands don't. */
export type ZoneKind = "top" | "bottom" | "left" | "right" | "buttons";

export type Zone = Rect & { kind: ZoneKind; label: string };

export type SafeZoneSpec = {
  id: SafePlatformId;
  name: string;
  short: string;
  /** Margins on 1080x1920. */
  margins: { top: number; bottom: number; left: number; right: number };
  /** Extra blocked area inside the margins (TikTok's button column). */
  column?: Rect;
  /** How the source states it, in its own units. */
  published: string;
  source: { label: string; url: string };
  note: string;
};

const TIKTOK_SCALE = FRAME.w / 720;

export const SAFE_ZONES: Record<SafePlatformId, SafeZoneSpec> = {
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    short: "TikTok",
    margins: { top: 160 * TIKTOK_SCALE, bottom: 440 * TIKTOK_SCALE, left: 80 * TIKTOK_SCALE, right: 80 * TIKTOK_SCALE },
    // 120 px wide, from 720 px above the bottom down to the bottom margin.
    column: { x: (720 - 80 - 120) * TIKTOK_SCALE, y: (1280 - 720) * TIKTOK_SCALE, w: 120 * TIKTOK_SCALE, h: (720 - 440) * TIKTOK_SCALE },
    published: "On a 720 × 1280 frame: 160 px top, 440 px bottom, 80 px each side, plus a 120 px button column on the right from 720 px above the bottom.",
    source: { label: "TikTok, Auction In-Feed Ads (standard safe zone file)", url: "https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads" },
    note: "TikTok says the zone also depends on caption length. A longer caption sits higher.",
  },
  instagram: {
    id: "instagram",
    name: "Instagram Reels",
    short: "Reels",
    margins: { top: Math.round(FRAME.h * 0.14), bottom: Math.round(FRAME.h * 0.35), left: Math.round(FRAME.w * 0.06), right: Math.round(FRAME.w * 0.06) },
    published: "“At least 14% of the top, 35% of the bottom, and 6% on each side” free of text and logos.",
    source: { label: "Meta Ads Guide, Instagram Reels video ads", url: "https://www.facebook.com/business/ads-guide/update/video/instagram-reels" },
    note: "Meta gives percentages so they work on any 9:16 size, and warns of extra cropping on screens taller than 9:16.",
  },
  youtube: {
    id: "youtube",
    name: "YouTube Shorts",
    short: "Shorts",
    margins: { top: 288, bottom: 672, left: 48, right: 192 },
    published: "Drawn on Google's 1080 × 1920 vertical safe-zone overlay: clear from 48 to 888 px across and 288 to 1248 px down.",
    source: { label: "Google Ads Help, About video ad specs (vertical overlay)", url: "https://support.google.com/google-ads/answer/13547298" },
    note: "Google's overlay is for vertical video ads, which run in Shorts. The wide right margin is the like, comment and share column.",
  },
};

export const SAFE_PLATFORMS: SafeZoneSpec[] = [SAFE_ZONES.tiktok, SAFE_ZONES.instagram, SAFE_ZONES.youtube];

export const ZONE_LABELS: Record<ZoneKind, string> = {
  top: "Top bar",
  bottom: "Name, caption & sound",
  left: "Edge",
  right: "Buttons & edge",
  buttons: "Action buttons",
};

/** The clear rectangle inside the margins (ignores TikTok's column). */
export function safeRect(p: SafeZoneSpec): Rect {
  const { top, bottom, left, right } = p.margins;
  return { x: left, y: top, w: FRAME.w - left - right, h: FRAME.h - top - bottom };
}

/** The bands a platform covers, as rectangles that don't overlap. */
export function zonesFor(p: SafeZoneSpec): Zone[] {
  const s = safeRect(p);
  const zones: Zone[] = [
    { kind: "top", label: ZONE_LABELS.top, x: 0, y: 0, w: FRAME.w, h: s.y },
    { kind: "bottom", label: ZONE_LABELS.bottom, x: 0, y: s.y + s.h, w: FRAME.w, h: FRAME.h - s.y - s.h },
    { kind: "left", label: ZONE_LABELS.left, x: 0, y: s.y, w: s.x, h: s.h },
    { kind: "right", label: p.margins.right > p.margins.left ? ZONE_LABELS.right : ZONE_LABELS.left, x: s.x + s.w, y: s.y, w: FRAME.w - s.x - s.w, h: s.h },
  ];
  if (p.column) zones.push({ kind: "buttons", label: ZONE_LABELS.buttons, ...p.column });
  return zones;
}

/**
 * The area none of the three apps covers: the tightest margin on each side,
 * minus whatever part of TikTok's button column is still inside it.
 */
export const COMBINED_SAFE: Rect = (() => {
  const top = Math.max(...SAFE_PLATFORMS.map((p) => p.margins.top));
  const bottom = Math.max(...SAFE_PLATFORMS.map((p) => p.margins.bottom));
  const left = Math.max(...SAFE_PLATFORMS.map((p) => p.margins.left));
  const right = Math.max(...SAFE_PLATFORMS.map((p) => p.margins.right));
  return { x: left, y: top, w: FRAME.w - left - right, h: FRAME.h - top - bottom };
})();

/** TikTok's button column, clipped to the combined safe area: the notch in its bottom-right corner. */
export const COMBINED_NOTCH: Rect | null = (() => {
  const c = SAFE_ZONES.tiktok.column;
  if (!c) return null;
  const s = COMBINED_SAFE;
  const x = Math.max(c.x, s.x);
  const y = Math.max(c.y, s.y);
  const r = Math.min(c.x + c.w, s.x + s.w);
  const b = Math.min(c.y + c.h, s.y + s.h);
  return r > x && b > y ? { x, y, w: r - x, h: b - y } : null;
})();

export function combinedZones(): Zone[] {
  const s = COMBINED_SAFE;
  const zones: Zone[] = [
    { kind: "top", label: ZONE_LABELS.top, x: 0, y: 0, w: FRAME.w, h: s.y },
    { kind: "bottom", label: ZONE_LABELS.bottom, x: 0, y: s.y + s.h, w: FRAME.w, h: FRAME.h - s.y - s.h },
    { kind: "left", label: ZONE_LABELS.left, x: 0, y: s.y, w: s.x, h: s.h },
    { kind: "right", label: ZONE_LABELS.right, x: s.x + s.w, y: s.y, w: FRAME.w - s.x - s.w, h: s.h },
  ];
  if (COMBINED_NOTCH) zones.push({ kind: "buttons", label: ZONE_LABELS.buttons, ...COMBINED_NOTCH });
  return zones;
}

export function zonesForView(view: SafeViewId): Zone[] {
  return view === "all" ? combinedZones() : zonesFor(SAFE_ZONES[view]);
}

export function safeRectForView(view: SafeViewId): Rect {
  return view === "all" ? COMBINED_SAFE : safeRect(SAFE_ZONES[view]);
}

/* ── Checking an element against the zones ───────────────────────────── */

function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const bt = Math.min(a.y + a.h, b.y + b.h);
  return r > x && bt > y ? { x, y, w: r - x, h: bt - y } : null;
}

export type ZoneHit = { kind: ZoneKind; label: string; px: number };

/**
 * Which bands an element overlaps, and by how much: the overlap's depth
 * into the band (height for top/bottom bands, width for side bands and the
 * button column).
 */
export function hitsFor(el: Rect, zones: Zone[]): ZoneHit[] {
  const out: ZoneHit[] = [];
  for (const z of zones) {
    const i = intersect(el, z);
    if (!i) continue;
    const px = Math.round(z.kind === "top" || z.kind === "bottom" ? i.h : i.w);
    const same = out.find((h) => h.label === z.label);
    if (same) same.px = Math.max(same.px, px);
    else out.push({ kind: z.kind, label: z.label, px });
  }
  return out;
}

/**
 * The nearest position inside a view's safe area for an element, keeping its
 * size where it fits. Steps clear of the button notch by moving up if there's
 * room, otherwise left.
 */
export function snapInto(el: Rect, view: SafeViewId): Rect {
  const s = safeRectForView(view);
  const w = Math.min(el.w, s.w);
  const h = Math.min(el.h, s.h);
  let x = Math.min(Math.max(el.x, s.x), s.x + s.w - w);
  let y = Math.min(Math.max(el.y, s.y), s.y + s.h - h);
  const notch = view === "all" ? COMBINED_NOTCH : view === "tiktok" ? SAFE_ZONES.tiktok.column ?? null : null;
  if (notch && intersect({ x, y, w, h }, notch)) {
    if (notch.y - h >= s.y) y = notch.y - h;
    else x = Math.max(s.x, notch.x - w);
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Elements people check most, sized on a 1080x1920 frame. */
export const ELEMENT_PRESETS = [
  { id: "caption", label: "Caption line", rect: { x: 160, y: 1440, w: 760, h: 150 } },
  { id: "title", label: "Title block", rect: { x: 160, y: 320, w: 700, h: 240 } },
  { id: "logo", label: "Logo", rect: { x: 820, y: 150, w: 200, h: 200 } },
  { id: "face", label: "Face", rect: { x: 340, y: 520, w: 400, h: 500 } },
] as const satisfies readonly { id: string; label: string; rect: Rect }[];

export type ElementPresetId = (typeof ELEMENT_PRESETS)[number]["id"];

/* ── Instagram profile grid crop ─────────────────────────────────────── */

/**
 * Since January 2025 Instagram's profile grid shows rectangles, cropped to
 * 3:4 from the center of a Reel's cover: on 1080x1920, the band from 240 to
 * 1680 px down.
 */
export const GRID_CROP: Rect = (() => {
  const h = Math.round((FRAME.w * 4) / 3);
  return { x: 0, y: (FRAME.h - h) / 2, w: FRAME.w, h };
})();

/* ── Upload specs, per app ───────────────────────────────────────────── */

export type SpecRow = { label: string; tiktok: string; instagram: string; youtube: string };

/** At-a-glance sheet for the post. Every cell is sourced in the post's Sources note. */
export const SPEC_SHEET: SpecRow[] = [
  { label: "Upload size", tiktok: "1080 × 1920", instagram: "1080 × 1920", youtube: "1080 × 1920" },
  { label: "Aspect ratio", tiktok: "9:16", instagram: "9:16", youtube: "9:16 or square" },
  {
    label: "Length",
    tiktok: "Up to 10 min for most accounts. Longer uploads have been tested",
    instagram: "3 min since January 2025. Meta says organic Reels can run to 15",
    youtube: "Up to 3 min. Longer becomes a regular video",
  },
  {
    label: "Biggest upload",
    tiktok: "Not published for posts (ads: 500 MB)",
    instagram: "Not published for posts (ads: 4 GB)",
    youtube: "256 GB or 12 hours. Shorts max out at 1080p",
  },
  { label: "File", tiktok: "MP4 or MOV", instagram: "MP4 or MOV", youtube: "MP4 with H.264 + AAC recommended" },
  {
    label: "Earns per view from",
    tiktok: `${TIKTOK_RULES.minSeconds / 60} min (Creator Rewards)`,
    instagram: "No per-view pay",
    youtube: "Any length (Shorts revenue sharing)",
  },
];

/** What happens at each length, per app. `seconds` is the upper end of the band. */
export const LENGTH_BANDS = [
  {
    id: "short",
    label: "Up to 1:00",
    seconds: 60,
    tiktok: "Posts, but can't earn from Creator Rewards",
    instagram: "A Reel",
    youtube: "A Short. The over-a-minute copyright block doesn't apply",
  },
  {
    id: "mid",
    label: "1:01 to 3:00",
    seconds: 180,
    tiktok: "Can earn from Creator Rewards",
    instagram: "A Reel",
    youtube: "A Short, but blocked worldwide if it has any active copyright claim",
  },
  {
    id: "long",
    label: "Over 3:00",
    seconds: 600,
    tiktok: "Posts, up to 10 min for most accounts",
    instagram: "Can still post as a Reel; Meta's ad guide says organic Reels run up to 15 min",
    youtube: "Not a Short: it's a regular video, even if it's vertical",
  },
] as const;

/**
 * Export settings for one master file. The numbers are YouTube's published
 * recommendations (the only app that publishes them); they're also safe for
 * TikTok and Instagram, which re-encode every upload anyway.
 */
export const EXPORT_SETTINGS = [
  { label: "Resolution", value: "1080 × 1920", why: "The shared size. Shorts upload at 1080p at most, so more pixels won't show there." },
  { label: "Container", value: "MP4, fast start", why: "YouTube asks for the moov atom at the front of the file, which most editors call fast start or web optimized." },
  { label: "Video codec", value: "H.264, High profile", why: "Plays everywhere. Progressive scan, no interlacing." },
  { label: "Frame rate", value: "Same as you shot", why: "24, 25, 30, 48, 50 or 60. Converting 30 to 60 adds nothing and can stutter." },
  { label: "Bitrate", value: "8 Mbps (12 at 50–60 fps)", why: "YouTube's 1080p figures for standard and high frame rates. It sets no upper limit." },
  { label: "Audio", value: "AAC-LC, 48 kHz, stereo", why: "YouTube's recommended codec and sample rate." },
  { label: "Color", value: "SDR, Rec. 709", why: "YouTube's standard for SDR uploads. If your phone records HDR, export SDR unless you've checked how each app shows it." },
] as const;

/** What changed, newest first. Add a row when an app changes a size or length rule. */
export const SPEC_TIMELINE = [
  {
    date: "2026-10-26",
    app: "Instagram",
    title: "“Features”: horizontal videos up to 90 minutes",
    body: "A separate long-form format, tested with select US creators after a trial in Brazil. Reels stay vertical; clips from a Feature can be posted as Reels that link to it.",
  },
  {
    date: "2025-12-08",
    app: "YouTube",
    title: "Three-minute Shorts for Official Artist Channels",
    body: "Square or vertical uploads up to three minutes from music artists are Shorts from this date, as they had been for everyone else since October 2024.",
  },
  {
    date: "2025-01-18",
    app: "Instagram",
    title: "Reels go to three minutes; the profile grid turns rectangular",
    body: "Reels went from 90 seconds to three minutes, and the grid moved from squares to 3:4 tiles, so covers are now cropped top and bottom instead of to a square.",
  },
  {
    date: "2024-10-15",
    app: "YouTube",
    title: "Shorts go to three minutes",
    body: "Any square or vertical upload up to three minutes counts as a Short. Videos uploaded before this date stay long-form.",
  },
  {
    date: "2024-05-16",
    app: "TikTok",
    title: "60-minute uploads tested",
    body: "TikTok tested 60-minute uploads with a small random group and said it had no immediate plans for a wider rollout. Most accounts work with 10 minutes, the limit since 2022.",
  },
] as const;

/** A shape name for a width x height, for the checker's aspect warning. */
export function shapeName(width: number, height: number): { ratio: string; vertical916: boolean } {
  const r = width / height;
  const known = [
    { ratio: "9:16", value: 9 / 16 },
    { ratio: "3:4", value: 3 / 4 },
    { ratio: "4:5", value: 4 / 5 },
    { ratio: "1:1", value: 1 },
    { ratio: "16:9", value: 16 / 9 },
  ];
  const hit = known.find((k) => Math.abs(k.value - r) / k.value < 0.015);
  return { ratio: hit?.ratio ?? `${width}:${height}`, vertical916: hit?.ratio === "9:16" };
}

export const px = (n: number): string => `${Math.round(n).toLocaleString("en-US")} px`;

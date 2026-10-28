import { YOUTUBE_LIMITS } from "./descriptions";

// YouTube thumbnail rules, shared by the thumbnail preview tool
// (/tools/youtube-thumbnail-preview), the "YouTube thumbnail size" post and
// their motion graphics, so the numbers can't drift apart.
//
// Sources (copied from each page on THUMBS_CHECKED):
//  - "Add custom thumbnails on YouTube" (support.google.com/youtube/answer/72431):
//    3840x2160 for videos and 2160x3840 for Shorts, minimum width 640 (videos)
//    / height 640 (Shorts), "image formats such as JPG or PNG", 2 MB on mobile
//    (10 MB podcasts), 50MB on desktop, 16:9 / 9:16 / 1:1 for podcast
//    playlists, the 4:5 auto-thumbnail for vertical videos with a 16:9
//    thumbnail, verified accounts only, Shorts thumbnails in Studio on a
//    computer only, the daily upload limit.
//  - "A/B test titles & thumbnails" (answer/13861714): up to 3, decided on
//    watch time (share), within two weeks, any variant under 1280x720
//    downscales all of them to 854x480, no Shorts / made for kids / mature /
//    private, results Winner / Performed Same / Inconclusive.
//  - "Check your YouTube thumbnail impressions" (answer/9314486): an
//    impression is a thumbnail shown for more than 1 second, at least 50%
//    visible.
//  - "Impressions & click-through-rate FAQs" (answer/7628154): half of all
//    channels and videos sit between 2% and 10% impressions CTR.
//  - "Thumbnail & title tips" (answer/12340300): "90% of the best-performing
//    videos have custom thumbnails"; judge CTR on Home and Suggested in the
//    first 24 hours.
// Re-check every quarter and when YouTube announces a thumbnail change, then
// bump the date and the post's updatedAt.

export const THUMBS_CHECKED = "2026-10-28";

export type ThumbFormatId = "video" | "short";

export type ThumbFormat = {
  id: ThumbFormatId;
  name: string;
  ratio: { w: number; h: number };
  ratioLabel: string;
  recommended: { w: number; h: number };
  /** The side YouTube sets a minimum for, and the minimum in pixels. */
  min: { side: "width" | "height"; px: number };
};

export const THUMB_FORMATS: Record<ThumbFormatId, ThumbFormat> = {
  video: { id: "video", name: "Video", ratio: { w: 16, h: 9 }, ratioLabel: "16:9", recommended: { w: 3840, h: 2160 }, min: { side: "width", px: 640 } },
  short: { id: "short", name: "Short", ratio: { w: 9, h: 16 }, ratioLabel: "9:16", recommended: { w: 2160, h: 3840 }, min: { side: "height", px: 640 } },
};

/** Upload limits in MB, by where you upload from. */
export const FILE_LIMITS = { desktopMb: 50, mobileMb: 2, mobilePodcastMb: 10 } as const;

/**
 * YouTube doesn't say whether "MB" means 1,000,000 or 1,048,576 bytes, so the
 * checker counts the smaller one: a file it passes is under the limit either way.
 */
export const BYTES_PER_MB = 1_000_000;

/** Formats YouTube names. Others may upload, but these are the ones it promises. */
export const NAMED_TYPES = ["image/jpeg", "image/png"] as const;

export const AB_TEST = {
  variants: 3,
  days: 14,
  /** A variant below this downscales every variant in the test to `downscaled`. */
  fullRes: { w: 1280, h: 720 },
  downscaled: { w: 854, h: 480 },
  excluded: ["Shorts", "made for kids", "mature audiences", "private videos", "scheduled lives and Premieres (until they end)"],
  results: [
    { label: "Winner", body: "One option clearly outperformed the others on watch time share. It's shown to everyone." },
    { label: "Performed Same", body: "The options did about equally well. Pick the one you prefer." },
    { label: "Inconclusive", body: "No strong difference. The first title and thumbnail you uploaded stays." },
  ],
} as const;

export const IMPRESSION_RULE = { seconds: 1, visiblePct: 50 } as const;
export const CTR_TYPICAL = { low: 2, high: 10 } as const;
export const CUSTOM_SHARE_OF_TOP = 90;
export const TITLE_LIMIT = YOUTUBE_LIMITS.title;

/**
 * Where a video thumbnail shows, roughly how wide (CSS px), and how it's laid
 * out. Widths are approximate: YouTube sizes its grid to the window, so they
 * describe a laptop screen and a typical phone, not a fixed spec.
 */
export type SurfaceId = "home" | "search" | "upnext" | "mobile";

export const SURFACES: { id: SurfaceId; name: string; width: number; note: string }[] = [
  { id: "home", name: "Home", width: 360, note: "Grid of three or four across on a laptop, title under the image." },
  { id: "search", name: "Search", width: 360, note: "Image on the left, title and description snippet beside it." },
  { id: "upnext", name: "Up next", width: 168, note: "The smallest place it appears: the column beside the player." },
  { id: "mobile", name: "Phone", width: 390, note: "Full width in the app's Home feed, the biggest it gets." },
];

export const SOURCES = {
  thumbnails: { label: "YouTube Help: Add custom thumbnails", url: "https://support.google.com/youtube/answer/72431" },
  abTest: { label: "YouTube Help: A/B test titles & thumbnails", url: "https://support.google.com/youtube/answer/13861714" },
  impressions: { label: "YouTube Help: Thumbnail impressions", url: "https://support.google.com/youtube/answer/9314486" },
  ctr: { label: "YouTube Help: Impressions & CTR FAQs", url: "https://support.google.com/youtube/answer/7628154" },
  tips: { label: "YouTube Help: Thumbnail & title tips", url: "https://support.google.com/youtube/answer/12340300" },
} as const;

/** Dated changes to how thumbnails work, oldest first. */
export const THUMB_TIMELINE: { date: string; title: string; body: string; source: { label: string; url: string } }[] = [
  {
    date: "2024-06-12",
    title: "Thumbnail testing opens to more channels",
    body: "Test & Compare, which shows up to three thumbnails to different viewers and keeps the one with the most watch time, rolls out to channels with advanced features on desktop. Titles were added to the same test later.",
    source: { label: "TechCrunch, June 12, 2024", url: "https://techcrunch.com/2024/06/12/youtube-creators-can-test-multiple-video-thumbnails/" },
  },
  {
    date: "2025-10-30",
    title: "The 2 MB limit goes to 50 MB",
    body: "YouTube announces it will raise the thumbnail limit from 2 MB to 50 MB so it can serve 4K thumbnails. The help page now recommends 3840 × 2160; uploads from the phone app are still capped at 2 MB.",
    source: { label: "9to5Google, October 30, 2025", url: "https://9to5google.com/2025/10/30/youtube-video-thumbnail-file-size-limits/" },
  },
  {
    date: "2026-07-25",
    title: "Custom thumbnails for Shorts",
    body: "Partner Program channels can upload a 9:16 thumbnail for a Short in YouTube Studio on a computer, with more channels to follow. It shows on the Home page and a channel's Shorts tab; the Shorts feed itself shows no thumbnail. A/B testing still isn't available for Shorts.",
    source: { label: "PPC Land, July 26, 2026", url: "https://ppc.land/youtube-ends-2-year-wait-for-shorts-thumbnails-but-blocks-a-b-testing/" },
  },
];

export type CheckLevel = "pass" | "warn" | "fail";
export type ThumbCheck = { id: string; level: CheckLevel; label: string; detail: string };

export type ThumbFile = { width: number; height: number; bytes: number; type: string };

const mb = (bytes: number): string => `${(bytes / BYTES_PER_MB).toFixed(bytes < 10 * BYTES_PER_MB ? 1 : 0)} MB`;

/** Greatest common divisor, for a readable ratio like 4:3. */
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

export function ratioName(w: number, h: number): string {
  const d = gcd(w, h);
  const rw = w / d;
  const rh = h / d;
  // Odd sizes (1366 × 768) give unreadable ratios; show a decimal instead.
  return rw > 50 || rh > 50 ? `${(w / h).toFixed(2)}:1` : `${rw}:${rh}`;
}

/** How far a size is from the format's shape, as a fraction (0 = exact). */
export function ratioError(w: number, h: number, format: ThumbFormat): number {
  return Math.abs(w / h / (format.ratio.w / format.ratio.h) - 1);
}

/** Checks one image against YouTube's published rules for the chosen format. */
export function checkThumbnail(file: ThumbFile, formatId: ThumbFormatId): ThumbCheck[] {
  const f = THUMB_FORMATS[formatId];
  const { width: w, height: h, bytes, type } = file;
  const checks: ThumbCheck[] = [];

  const err = ratioError(w, h, f);
  checks.push(
    err <= 0.01
      ? { id: "ratio", level: "pass", label: `${f.ratioLabel} shape`, detail: `${w} × ${h} is ${f.ratioLabel}, the shape YouTube asks for.` }
      : {
          id: "ratio",
          level: err <= 0.05 ? "warn" : "fail",
          label: `Not ${f.ratioLabel}`,
          detail: `${w} × ${h} is ${ratioName(w, h)}. YouTube fits it into a ${f.ratioLabel} box, so expect bars or a crop. Resize the canvas to ${f.recommended.w} × ${f.recommended.h}.`,
        },
  );

  const side = f.min.side === "width" ? w : h;
  if (side < f.min.px) {
    checks.push({ id: "min", level: "fail", label: `Under ${f.min.px} px ${f.min.side}`, detail: `YouTube's minimum is ${f.min.px} px ${f.min.side}; this is ${side} px.` });
  } else if (f.id === "video" && (w < AB_TEST.fullRes.w || h < AB_TEST.fullRes.h)) {
    checks.push({
      id: "min",
      level: "warn",
      label: "Below 1280 × 720",
      detail: `Uploads, but in an A/B test one thumbnail this small drops every option in the test to ${AB_TEST.downscaled.w} × ${AB_TEST.downscaled.h}.`,
    });
  } else {
    const big = w >= f.recommended.w && h >= f.recommended.h;
    checks.push({
      id: "min",
      level: "pass",
      label: big ? "Full 4K size" : "Big enough",
      detail: big
        ? `At or above the ${f.recommended.w} × ${f.recommended.h} YouTube recommends.`
        : `Above the minimum. YouTube recommends ${f.recommended.w} × ${f.recommended.h}, so export bigger if your source allows.`,
    });
  }

  if (bytes > FILE_LIMITS.desktopMb * BYTES_PER_MB) {
    checks.push({ id: "bytes", level: "fail", label: `Over ${FILE_LIMITS.desktopMb} MB`, detail: `${mb(bytes)} is over the ${FILE_LIMITS.desktopMb} MB limit even on a computer. Export as JPG.` });
  } else if (bytes > FILE_LIMITS.mobileMb * BYTES_PER_MB) {
    checks.push({
      id: "bytes",
      level: "warn",
      label: "Computer upload only",
      detail: `${mb(bytes)} is under the ${FILE_LIMITS.desktopMb} MB desktop limit but over the ${FILE_LIMITS.mobileMb} MB phone limit. Upload it in YouTube Studio on a computer.`,
    });
  } else {
    checks.push({ id: "bytes", level: "pass", label: "Uploads anywhere", detail: `${mb(bytes)} is under the ${FILE_LIMITS.mobileMb} MB limit for phones and the ${FILE_LIMITS.desktopMb} MB limit for computers.` });
  }

  const named = (NAMED_TYPES as readonly string[]).includes(type);
  checks.push(
    named
      ? { id: "type", level: "pass", label: type === "image/png" ? "PNG" : "JPG", detail: "A format YouTube names on its thumbnail help page." }
      : {
          id: "type",
          level: "warn",
          label: type ? `${type.replace("image/", "").toUpperCase()} file` : "Unknown format",
          detail: "YouTube's help page names JPG and PNG. Export as one of those to be sure it's accepted.",
        },
  );

  return checks;
}

/** "12:04" style duration from a free-text field; null when it isn't one. */
export function parseDuration(text: string): string | null {
  const t = text.trim();
  return /^(\d{1,2}:)?\d{1,2}:\d{2}$/.test(t) ? t : null;
}

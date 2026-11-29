import { SIGNAL_EXAMPLE } from "./tiktok-algorithm";
import { YPP } from "./youtube-pay";
import { WATCH_HOURS_EXCLUDED, viewsForHours } from "./ypp";

// Data and math behind /tools/retention-calculator (T29) and
// /blog/audience-retention (B36), so the two pages can't disagree.
//
// Metric names and definitions are copied from each app's own pages, checked
// RETENTION_CHECKED:
//  - YouTube Help 12220281 "Understand your YouTube content performance"
//    (Stayed to watch, average view duration, average percentage viewed,
//    engaged views, typical retention)
//  - YouTube Help 9314415 "Measure key moments for audience retention"
//    (Intro = still watching after 30 s, top moments, spikes, dips, the
//    60-second / 100-view minimum, segment views can exceed the view count)
//  - Meta for Developers, Dec 3, 2025 (Reels skip rate definition)
//  - Social Media Today, Aug 24, 2025 (Instagram's Reels retention chart and
//    skip rate replacing view rate, quoting Instagram)
//  - Meta Newsroom, Apr 2023 (Reels average watch time = watch time ÷ total plays)
//  - TikTok's own 2020 "How TikTok recommends videos" (via tiktok-algorithm.ts)
//    and Buffer's TikTok analytics guide for the TikTok Studio metric names
//    (TikTok's help pages are geo-blocked from where this was checked).
//
// None of these apps publishes a "good" retention number. Never add one here:
// the tool compares a video with the creator's own videos instead.

export const RETENTION_CHECKED = "2026-11-29";

export type RetentionPlatformId = "youtube" | "shorts" | "tiktok" | "reels";

export type FirstSecondsMetric = {
  /** The app's own label. */
  label: string;
  /** "stay" = share who kept watching; "skip" = share who left. */
  kind: "stay" | "skip";
  /** The window it measures, as the app describes it. */
  window: string;
  /** The app's definition, quoted or closely paraphrased. */
  definition: string;
};

export type RetentionPlatform = {
  id: RetentionPlatformId;
  name: string;
  /** Short name for tabs. */
  short: string;
  /** The app's name for the average-time metric. */
  watchLabel: string;
  watchDefinition: string;
  /** Where to find it, step by step. */
  where: string[];
  /** The first-seconds metric, when the app reports one. */
  first?: FirstSecondsMetric;
  /** The end-of-video metric, when the app reports one. */
  finish?: { label: string; definition: string };
  /** The app's own name for its retention graph, where we've seen it named. */
  graph?: string;
  /** Typical length used for the drop-off finder's first checkpoint (seconds). */
  openingCheck: number;
  /** Watch hours from this format count toward the Partner Program. */
  countsForWatchHours: boolean;
  sources: SourceId[];
};

export type SourceId = "ytPerformance" | "ytMoments" | "ytRecs" | "metaSkip" | "igRetention" | "igWatch" | "tiktokSignals" | "bufferTiktok";

export const RETENTION_SOURCES: Record<SourceId, { label: string; href: string }> = {
  ytPerformance: { label: "YouTube Help: Understand your YouTube content performance", href: "https://support.google.com/youtube/answer/12220281?hl=en" },
  ytMoments: { label: "YouTube Help: Measure key moments for audience retention", href: "https://support.google.com/youtube/answer/9314415?hl=en" },
  ytRecs: { label: "YouTube: How YouTube Works, recommendations", href: "https://www.youtube.com/howyoutubeworks/product-features/recommendations/" },
  metaSkip: { label: "Meta for Developers: Instagram API updates for Insights (Dec 3, 2025)", href: "https://developers.facebook.com/blog/post/2025/12/03/instragram-api-updates/" },
  igRetention: { label: "Social Media Today: Instagram adds retention metrics for Reels (Aug 24, 2025)", href: "https://www.socialmediatoday.com/news/instagram-adds-retention-insights-reels/758464/" },
  igWatch: { label: "Meta Newsroom: New features on Instagram Reels, average watch time (Apr 2023)", href: "https://about.fb.com/news/2023/04/instagram-reels-trending-audio-and-gifts-updates/" },
  tiktokSignals: { label: "TikTok Newsroom: How TikTok recommends videos #ForYou (Jun 18, 2020)", href: "https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you" },
  bufferTiktok: { label: "Buffer: TikTok analytics metric names (read through search)", href: "https://buffer.com/resources/tiktok-analytics/" },
};

export const RETENTION_PLATFORMS: RetentionPlatform[] = [
  {
    id: "youtube",
    name: "YouTube videos",
    short: "YouTube",
    watchLabel: "Average view duration",
    watchDefinition: "Average minutes watched among those who stayed to watch, calculated from engaged views.",
    where: ["YouTube Studio", "Analytics", "Content", "Videos"],
    first: {
      label: "Intro",
      kind: "stay",
      window: "first 30 seconds",
      definition: "The percentage of your audience still watching after the first 30 seconds.",
    },
    graph: "Key moments for audience retention",
    openingCheck: 30,
    countsForWatchHours: true,
    sources: ["ytPerformance", "ytMoments"],
  },
  {
    id: "shorts",
    name: "YouTube Shorts",
    short: "Shorts",
    watchLabel: "Average view duration",
    watchDefinition: "Average minutes watched among those who stayed to watch, calculated from engaged views (views that kept watching past the first seconds, loops not counted).",
    where: ["YouTube Studio", "Analytics", "Content", "Shorts"],
    first: {
      label: "Stayed to watch",
      kind: "stay",
      window: "initial seconds",
      definition: "The percentage of times viewers stayed to watch past the initial seconds of a Short.",
    },
    openingCheck: 3,
    countsForWatchHours: false,
    sources: ["ytPerformance"],
  },
  {
    id: "tiktok",
    name: "TikTok",
    short: "TikTok",
    watchLabel: "Average watch time",
    watchDefinition: "How long viewers kept watching, on average.",
    where: ["TikTok Studio", "Your video", "More insights"],
    finish: { label: "Watched full video", definition: "The share of viewers who watched to the end." },
    openingCheck: 3,
    countsForWatchHours: false,
    sources: ["tiktokSignals", "bufferTiktok"],
  },
  {
    id: "reels",
    name: "Instagram Reels",
    short: "Reels",
    watchLabel: "Average watch time",
    watchDefinition: "Total watch time divided by the number of plays, replays included.",
    where: ["Instagram", "Your Reel", "View insights"],
    first: {
      label: "Skip rate",
      kind: "skip",
      window: "first 3 seconds",
      definition: "The percentage of views where viewers skip a Reel within the first 3 seconds.",
    },
    graph: "Retention",
    openingCheck: 3,
    countsForWatchHours: false,
    sources: ["igWatch", "metaSkip", "igRetention"],
  },
];

export const RETENTION_PLATFORM_BY_ID = Object.fromEntries(RETENTION_PLATFORMS.map((p) => [p.id, p])) as Record<RetentionPlatformId, RetentionPlatform>;

/** Quotes the pages rely on, verbatim from the source. */
export const QUOTES = {
  /** Instagram on its Reels retention chart (via Social Media Today, Aug 24, 2025). */
  igFlat: "With Retention, you'll always see a downward slope, but the flatter the line, the more engaged your audience is.",
  /** YouTube Help 9314415. */
  ytTaper: "Videos on YouTube generally taper off during the playback period",
  ytTypical: "You can also use typical retention to compare your 10 latest videos of similar length.",
  ytOverCount:
    "The absolute number of views for a segment of a video is expected at times to exceed your video's overall view count. This is because within a single view the same viewer may watch portions of your content multiple times.",
  /** TikTok's own example of a strong signal (2020). */
  tiktokStrong: SIGNAL_EXAMPLE.strong,
} as const;

/** YouTube's key-moments report needs this much before it shows (9314415). */
export const MOMENTS_MINIMUM = { seconds: 60, views: 100 } as const;

/* ── Math ────────────────────────────────────────────────────────────── */

/** "8:20", "1:02:03", "45" or "45s" → seconds. Null when it can't be read. */
export function parseDuration(raw: string): number | null {
  const s = raw.trim().replace(/s$/i, "");
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const parts = s.split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.slice(1).some((x) => x >= 60)) return null;
  return nums.reduce((acc, x) => acc * 60 + x, 0);
}

/** 500 → "8:20", 3723 → "1:02:03". */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Average percentage viewed: average watch time ÷ length × 100. */
export function percentViewed(avgSeconds: number, lengthSeconds: number): number | null {
  if (!(lengthSeconds > 0) || !(avgSeconds >= 0)) return null;
  return (avgSeconds / lengthSeconds) * 100;
}

/** "37%" / "37.4%" / "112%". */
export function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value >= 100 || Number.isInteger(value) ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
}

/** Share who stayed past the opening, from either kind of first-seconds metric. */
export function stayedShare(metric: FirstSecondsMetric, value: number): number {
  return metric.kind === "skip" ? 100 - value : value;
}

/** Watch hours a video earned: views × average view duration. */
export function watchHours(views: number, avgSeconds: number): number {
  return (views * avgSeconds) / 3600;
}

/** Views at this average view duration needed to reach the Partner Program's watch-hour bar(s). */
export function viewsForYpp(avgSeconds: number): { hours: number; views: number; from?: string }[] {
  if (!(avgSeconds > 0)) return [];
  const minutes = avgSeconds / 60;
  return [
    { hours: YPP.watchHours, views: viewsForHours(YPP.watchHours, minutes) },
    { hours: YPP.watchHours2027, views: viewsForHours(YPP.watchHours2027, minutes), from: YPP.changeDate },
  ];
}

export const SHORTS_EXCLUDED_FROM_HOURS = WATCH_HOURS_EXCLUDED.includes("YouTube Shorts");

/* ── Drop-off finder ─────────────────────────────────────────────────── */

export type SegmentId = "opening" | "setup" | "middle" | "late" | "ending";

export type Checkpoint = { at: number; label: string; segment: SegmentId };

/** Checkpoints for a video: the opening check, then 25%, 50%, 75% and the end. */
export function checkpointsFor(lengthSeconds: number, openingCheck: number): Checkpoint[] {
  const opening = Math.min(openingCheck, Math.max(1, Math.floor(lengthSeconds * 0.2)));
  return [
    { at: opening, label: formatDuration(opening), segment: "opening" },
    { at: lengthSeconds * 0.25, label: formatDuration(lengthSeconds * 0.25), segment: "setup" },
    { at: lengthSeconds * 0.5, label: formatDuration(lengthSeconds * 0.5), segment: "middle" },
    { at: lengthSeconds * 0.75, label: formatDuration(lengthSeconds * 0.75), segment: "late" },
    { at: lengthSeconds, label: formatDuration(lengthSeconds), segment: "ending" },
  ];
}

export type SegmentResult = {
  segment: SegmentId;
  from: number;
  to: number;
  /** Percentage points lost (negative = the line rose). */
  lost: number;
  /** Points a smooth taper from the opening point to the end would lose here (the opening: its own loss). */
  expected: number;
  /** lost − expected: points lost beyond the smooth taper. */
  excess: number;
};

/**
 * A normal retention line falls fast early and flattens later. The baseline
 * is a smooth exponential taper from the opening point down to the lowest later point,
 * so a steep stretch right after the opening isn't mistaken for a leak when
 * the whole line simply tapers (checked against CURVE_SHAPES: the steady slide
 * finds no leak, the dip finds the middle, the end drop the ending, the cliff
 * the setup, a replayed Short none).
 */
function taper(lengthSeconds: number, checkpoints: Checkpoint[], values: number[]): (t: number) => number {
  const t0 = checkpoints[0].at / lengthSeconds;
  const v0 = Math.max(values[0], 0.5);
  // The lowest later point, not the last: a Short that's replayed climbs at the end.
  const vEnd = Math.max(Math.min(...values.slice(1)), 0.5);
  const span = 1 - t0;
  const k = span > 0 ? Math.log(v0 / vEnd) / span : 0;
  return (t: number) => v0 * Math.exp(-k * (t / lengthSeconds - t0));
}

/**
 * Splits the retention line into segments. `values` are the % still watching
 * at each checkpoint; the line starts at 100% at 0:00.
 */
export function segmentsFor(lengthSeconds: number, checkpoints: Checkpoint[], values: number[]): SegmentResult[] {
  const smooth = taper(lengthSeconds, checkpoints, values);
  let prevAt = 0;
  let prevValue = 100;
  return checkpoints.map((c, i) => {
    const value = values[i];
    const lost = prevValue - value;
    const expected = i === 0 ? lost : smooth(prevAt) - smooth(c.at);
    const r: SegmentResult = { segment: c.segment, from: prevAt, to: c.at, lost, expected, excess: lost - expected };
    prevAt = c.at;
    prevValue = value;
    return r;
  });
}

/** Average % viewed estimated from the points (area under the line, straight lines between points). */
export function areaUnderCurve(lengthSeconds: number, checkpoints: Checkpoint[], values: number[]): number {
  let area = 0;
  let prevAt = 0;
  let prevValue = 100;
  checkpoints.forEach((c, i) => {
    area += ((prevValue + values[i]) / 2) * ((c.at - prevAt) / lengthSeconds);
    prevAt = c.at;
    prevValue = values[i];
  });
  return area;
}

/** Points beyond the smooth taper before a part counts as a leak. The setup sits next to the opening's steep fall, so it needs more. */
export const LEAK_MIN_EXCESS: Record<Exclude<SegmentId, "opening">, number> = { setup: 8, middle: 3, late: 3, ending: 3 };

/** The later part (not the opening) that loses the most beyond a smooth taper, any part where the line rose, and whether the ending also falls off. */
export function diagnose(segments: SegmentResult[]): { leak: SegmentResult | null; rises: SegmentResult[]; endDrop: boolean } {
  const isLeak = (s: SegmentResult): boolean => s.segment !== "opening" && s.lost > 0 && s.excess >= LEAK_MIN_EXCESS[s.segment];
  const leak = segments.filter(isLeak).reduce<SegmentResult | null>((best, s) => (!best || s.excess > best.excess ? s : best), null);
  const rises = segments.filter((s) => s.lost < 0);
  const ending = segments.find((s) => s.segment === "ending");
  return { leak, rises, endDrop: Boolean(ending && isLeak(ending)) };
}

/** What a drop in each part of the video usually means, and the edit to try. Our reading, not the apps'. */
export const SEGMENT_FIXES: Record<SegmentId, { name: string; means: string; fix: string }> = {
  opening: {
    name: "Opening",
    means: "The first frame and line didn't match what the title, thumbnail or feed promised, or took too long to start.",
    fix: "Open on the most interesting image and say the payoff or the question in the first line. Cut greetings, logos and \"in this video\".",
  },
  setup: {
    name: "Setup",
    means: "People got the promise, then had to sit through context before anything new arrived.",
    fix: "Move the first real fact, twist or step earlier. Cut background the viewer doesn't need yet.",
  },
  middle: {
    name: "Middle",
    means: "A stretch repeats itself or runs long on one idea or one picture.",
    fix: "Watch the drop's timestamp, cut the slowest 10 to 20 seconds around it, and change the picture with every new line.",
  },
  late: {
    name: "Late middle",
    means: "The video has paid off its main promise and the rest feels optional.",
    fix: "Hold back one payoff for the last quarter, and say early that it's coming (an open loop).",
  },
  ending: {
    name: "Ending",
    means: "Viewers sensed the end: a recap, an outro or a sign-off they've heard before.",
    fix: "End on the last payoff instead of a wrap-up. Put the subscribe or follow ask earlier. On Shorts, let the last line lead back into the first.",
  },
};

/** The worked example on both pages: an 8:20 YouTube video. */
export const EXAMPLE = {
  platform: "youtube" as RetentionPlatformId,
  length: 500,
  avg: 190,
  views: 12_000,
  /** % still watching at 0:30, 2:05, 4:10, 6:15 and 8:20 (area ≈ the 38% viewed above; a leak in the middle). */
  curve: [56, 47, 32, 28, 23],
} as const;

/** Defaults for a 45-second Short, used when someone switches the finder to a short-form app. */
export const SHORT_EXAMPLE = {
  length: 45,
  avg: 28,
  curve: [78, 66, 60, 55, 49],
} as const;

/* ── Curve shapes (blog figure) ──────────────────────────────────────── */

export type CurveShape = {
  id: string;
  name: string;
  /** % still watching at 0, 10, 20 … 100% of the runtime (11 points). */
  points: number[];
  means: string;
  change: string;
};

export const CURVE_SHAPES: CurveShape[] = [
  {
    id: "cliff",
    name: "Cliff at the start",
    points: [100, 52, 46, 43, 41, 39, 37, 35, 33, 31, 29],
    means: "Most people left before the video got going. The opening didn't match what they expected.",
    change: "Rewrite the first line and first frame, or the title and thumbnail if they promise something the opening doesn't show.",
  },
  {
    id: "slide",
    name: "Steady slide",
    points: [100, 82, 74, 68, 63, 58, 54, 50, 46, 43, 40],
    means: "Normal. Every video loses people as it plays; the question is how steep the slide is.",
    change: "Compare the slope with your other videos of the same length. Tighten the whole script rather than one moment.",
  },
  {
    id: "dip",
    name: "Sudden dip in the middle",
    points: [100, 84, 77, 72, 69, 54, 51, 49, 47, 45, 43],
    means: "Something at that timestamp made people skip ahead or leave: a slow stretch, a tangent, an ad read.",
    change: "Go to the exact second, watch 15 seconds either side, and cut or shorten what's there.",
  },
  {
    id: "spike",
    name: "Bump upward",
    points: [100, 83, 75, 70, 66, 74, 62, 58, 55, 52, 49],
    means: "People rewound or replayed that part. It was the best moment, or hard to follow the first time.",
    change: "If it's the best moment, open with something like it next time. If it was confusing, slow it down or add a caption.",
  },
  {
    id: "end",
    name: "Drop before the end",
    points: [100, 84, 77, 72, 68, 65, 62, 60, 58, 46, 38],
    means: "Viewers saw the end coming: a recap, an outro, a sign-off.",
    change: "Finish on the last payoff. Move calls to action earlier and keep the closing under a few seconds.",
  },
  {
    id: "loop",
    name: "Ends above where it should (Shorts)",
    points: [100, 88, 84, 81, 79, 77, 76, 75, 75, 78, 86],
    means: "On a Short, a line that climbs at the end means people watched it again.",
    change: "Keep the ending that leads back into the start. It's working.",
  },
];

/* ── Sentence text for the MDX prose and FAQs (imported there, never retyped) ── */

const en = (x: number): string => Math.round(x).toLocaleString("en-US");

export const R = {
  exampleLength: formatDuration(EXAMPLE.length),
  exampleAvg: formatDuration(EXAMPLE.avg),
  exampleApv: formatPct(percentViewed(EXAMPLE.avg, EXAMPLE.length)),
  exampleIntro: `${EXAMPLE.curve[0]}%`,
  exampleViews: en(EXAMPLE.views),
  exampleHours: en(watchHours(EXAMPLE.views, EXAMPLE.avg)),
  momentsSeconds: String(MOMENTS_MINIMUM.seconds),
  momentsViews: String(MOMENTS_MINIMUM.views),
  watchHours: en(YPP.watchHours),
  yppViews: en(viewsForYpp(EXAMPLE.avg)[0].views),
  shortLength: String(SHORT_EXAMPLE.length),
  shapes: String(CURVE_SHAPES.length),
};

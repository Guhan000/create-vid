// Posting-time study data for "Best Time to Post on TikTok, Reels & Shorts"
// (/blog/best-time-to-post). The post's tables, its time zone converter and
// the cover animation all read from here, so a number is only ever typed once.
//
// Every figure is copied from the study's own page, not from a summary of it
// (several summaries misquote them). Checked 2026-10-22:
// - Buffer, "Best Time to Post on TikTok in 2026", published 2026-09-14:
//   7.1M posts, median engagement rate, times normalized to local time.
// - Buffer, "Best Time to Post on Instagram", published 2026-09-23: 9.6M posts
//   (Jan 2024 – Dec 2025), median engagement rate, all post types together
//   (not Reels-only).
// - Buffer, "Best Time to Post on YouTube", published 2026-07-24: 1.8M videos,
//   median engagement, separate Shorts ranking.
// - Sprout Social, "Best times to post on TikTok" (2026-03-31) and "Best times
//   to post on Instagram" (2026): ~2B engagements across ~307,000 profiles of
//   30,000+ Sprout customers, Nov 27 2025 – Feb 27 2026, total engagement
//   volume, local time. Sprout's dataset has no YouTube.
// - Later, "Best time to post on Instagram" (updated 2026-04-21): 975K+ Reels
//   from Jan – Oct 2024, engagement rate, audience local time.
// Re-check when a study is republished and bump the post's updatedAt.

export type PostingPlatformId = "tiktok" | "instagram" | "youtube";
export type DayId = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const DAYS: { id: DayId; short: string; name: string }[] = [
  { id: "mon", short: "Mon", name: "Monday" },
  { id: "tue", short: "Tue", name: "Tuesday" },
  { id: "wed", short: "Wed", name: "Wednesday" },
  { id: "thu", short: "Thu", name: "Thursday" },
  { id: "fri", short: "Fri", name: "Friday" },
  { id: "sat", short: "Sat", name: "Saturday" },
  { id: "sun", short: "Sun", name: "Sunday" },
];

export type Study = {
  id: "buffer" | "sprout" | "later";
  name: string;
  /** What was counted, in plain words. */
  measures: string;
  /** Whose accounts are in it. */
  sample: string;
  url: string;
};

export const STUDIES: Record<Study["id"], Study> = {
  buffer: {
    id: "buffer",
    name: "Buffer",
    measures: "Median engagement rate per post: how well a typical post did for its size.",
    sample: "Posts scheduled through Buffer, a tool used by creators and small businesses.",
    url: "https://buffer.com/resources/",
  },
  sprout: {
    id: "sprout",
    name: "Sprout Social",
    measures: "Total engagement volume: when the most likes, comments, shares, clicks and messages happened.",
    sample: "About 307,000 profiles belonging to 30,000+ Sprout customers, mostly brands.",
    url: "https://sproutsocial.com/insights/",
  },
  later: {
    id: "later",
    name: "Later",
    measures: "Engagement rate of Reels by posting hour.",
    sample: "975,000+ Reels from accounts using Later, January to October 2024.",
    url: "https://later.com/blog/best-time-to-post-on-instagram/",
  },
};

/** One study's answer for one platform. Times are the audience's local time. */
export type PlatformFinding = {
  study: Study["id"];
  /** Size and dates, as the study states them. */
  scope: string;
  published: string;
  top: string;
  bestDay: string;
  worstDay: string;
  /** Best slot(s) or window per day; null = the study says avoid or lists none. */
  days: Record<DayId, string | null>;
  note?: string;
};

export type PostingPlatform = {
  id: PostingPlatformId;
  name: string;
  /** Where the studies overlap: the slot to start testing from. */
  start: { day: DayId; from: number; to: number; label: string; why: string };
  findings: PlatformFinding[];
  /** What the studies disagree on, one line. */
  conflict: string;
};

export const POSTING_PLATFORMS: PostingPlatform[] = [
  {
    id: "tiktok",
    name: "TikTok",
    start: {
      day: "thu",
      from: 13,
      to: 17,
      label: "Thursday, 1 to 5 p.m.",
      why: "Buffer's best Thursday slot is 1 p.m. and Sprout's Thursday window is 1 to 5 p.m. It's the one slot both big studies back.",
    },
    findings: [
      {
        study: "buffer",
        scope: "7.1M posts",
        published: "Sep 2026",
        top: "Sunday 9 a.m., then Monday 1 p.m. and Sunday 1 p.m.",
        bestDay: "Saturday",
        worstDay: "Wednesday and Thursday",
        days: { mon: "1 p.m.", tue: "6 a.m.", wed: "10 p.m.", thu: "1 p.m.", fri: "6 p.m.", sat: "5 p.m.", sun: "9 a.m." },
      },
      {
        study: "sprout",
        scope: "~2B engagements, Nov 2025 – Feb 2026",
        published: "Mar 2026",
        top: "Tuesday to Thursday, 2 to 6 p.m.",
        bestDay: "Tuesday, Wednesday, Thursday",
        worstDay: "Sunday (weekends low)",
        days: { mon: "3–5 p.m.", tue: "2–6 p.m.", wed: "1–8 p.m.", thu: "1–5 p.m.", fri: "3–5 p.m.", sat: null, sun: null },
      },
    ],
    conflict: "Weekends. Buffer's best day is Saturday and its top slot is Sunday morning; Sprout says avoid both.",
  },
  {
    id: "instagram",
    name: "Instagram Reels",
    start: {
      day: "wed",
      from: 12,
      to: 18,
      label: "Wednesday, 12 to 6 p.m.",
      why: "Buffer's two best Wednesday slots are 12 p.m. and 6 p.m., and Sprout's Wednesday window runs 12 to 9 p.m.",
    },
    findings: [
      {
        study: "buffer",
        scope: "9.6M posts, Jan 2024 – Dec 2025",
        published: "Sep 2026",
        top: "Thursday 9 a.m., Wednesday 12 p.m., Wednesday 6 p.m.",
        bestDay: "Wednesday",
        worstDay: "Friday and Saturday",
        days: { mon: "7 p.m.", tue: "7 p.m.", wed: "12 p.m.", thu: "9 a.m.", fri: "10 p.m.", sat: "9 p.m.", sun: "9 p.m." },
        note: "All post types together, not Reels alone.",
      },
      {
        study: "sprout",
        scope: "~2B engagements, Nov 2025 – Feb 2026",
        published: "2026",
        top: "Tuesday 1–7 p.m. and Wednesday 12–9 p.m.",
        bestDay: "Tuesday and Wednesday",
        worstDay: "Weekends",
        days: { mon: "2–4 p.m.", tue: "1–7 p.m.", wed: "12–9 p.m.", thu: "12–2 p.m.", fri: null, sat: null, sun: null },
      },
    ],
    conflict: "The hour. Later's Reels-only data (2024) puts the best time at midnight, with Monday the best day.",
  },
  {
    id: "youtube",
    name: "YouTube Shorts",
    start: {
      day: "fri",
      from: 16,
      to: 19,
      label: "Friday, 4 to 7 p.m.",
      why: "Buffer's three best Shorts slots of the whole week are Friday at 4, 6 and 7 p.m.",
    },
    findings: [
      {
        study: "buffer",
        scope: "1.8M videos",
        published: "Jul 2026",
        top: "Friday 4 p.m., 6 p.m. and 7 p.m.",
        bestDay: "Friday, then Saturday and Thursday",
        worstDay: "Monday and Tuesday",
        days: { mon: "8 p.m.", tue: "8 p.m.", wed: "7 p.m.", thu: "7 p.m.", fri: "4 p.m.", sat: "7 p.m.", sun: "7 p.m." },
        note: "Shorts ranked separately from long videos, which peak on Sunday morning instead.",
      },
    ],
    conflict: "Nothing to compare yet: Sprout's dataset doesn't include YouTube, so Buffer is the only large Shorts study.",
  },
];

export const PLATFORM_BY_ID: Record<PostingPlatformId, PostingPlatform> = Object.fromEntries(POSTING_PLATFORMS.map((p) => [p.id, p])) as Record<
  PostingPlatformId,
  PostingPlatform
>;

/** Audience locations for the time zone converter (IANA names). */
export const AUDIENCE_ZONES: { id: string; label: string }[] = [
  { id: "America/New_York", label: "US & Canada, Eastern" },
  { id: "America/Chicago", label: "US Central" },
  { id: "America/Los_Angeles", label: "US & Canada, Pacific" },
  { id: "America/Mexico_City", label: "Mexico City" },
  { id: "America/Sao_Paulo", label: "Brazil (São Paulo)" },
  { id: "Europe/London", label: "UK & Ireland" },
  { id: "Europe/Berlin", label: "Central Europe" },
  { id: "Africa/Lagos", label: "Nigeria" },
  { id: "Asia/Dubai", label: "UAE" },
  { id: "Asia/Kolkata", label: "India" },
  { id: "Asia/Jakarta", label: "Indonesia (Jakarta)" },
  { id: "Asia/Manila", label: "Philippines" },
  { id: "Australia/Sydney", label: "Australia, Eastern" },
];

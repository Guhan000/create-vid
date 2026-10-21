// Platform rules, tiers and example set for the Hashtag Generator
// (/tools/hashtag-generator). The API prompt, the tool UI and the tool page all
// read from here, so a platform's rule and the set the tool builds never drift.
//
// Sources (checked 2026-10-21):
// - YouTube Help "Use hashtags for YouTube videos" (support.google.com/youtube/answer/6390658):
//   up to 3 hashtags show by the title; more than 60 and YouTube ignores every
//   hashtag on the video; no spaces; unrelated or excessive tags can get the
//   video removed or hidden from search.
// - Instagram (@creators, December 2025, reported by Social Media Today): posts
//   and reels limited to 5 hashtags; generic tags like #reels and #explore
//   discouraged.
// - TikTok publishes no hashtag count; hashtags count toward the caption.

export { HOOK_NICHES as HASHTAG_NICHES, type HookNicheId as HashtagNicheId } from "./hooks";

export type HashtagTier = "specific" | "community" | "broad";

export const HASHTAG_TIERS: { id: HashtagTier; name: string; job: string; count: number; rule: string }[] = [
  {
    id: "specific",
    name: "Specific",
    job: "What this one video is about.",
    count: 4,
    rule: "Names the exact subject of this video: the dish, the game, the place, the problem. Someone searching it wants this video and little else.",
  },
  {
    id: "community",
    name: "Community",
    job: "The people who follow this kind of video.",
    count: 4,
    rule: "A tag a real community of viewers or creators uses for this kind of content (the hobby, the audience, the recurring format), wider than the video itself but still clearly on topic.",
  },
  {
    id: "broad",
    name: "Broad",
    job: "The category, so the platform files it right.",
    count: 2,
    rule: "One or two words naming the general category. Still a real topic (#Cooking, #Gardening), never a reach tag like #viral or #fyp.",
  },
];

export type HashtagPlatformId = "youtube" | "tiktok" | "instagram";

export type HashtagPlatform = {
  id: HashtagPlatformId;
  name: string;
  /** How many tags the tool hands over for this platform. */
  setSize: number;
  /** The platform's own rule, stated as the platform states it. */
  rule: string;
  /** Where to paste the set. */
  where: string;
};

export const HASHTAG_PLATFORMS: HashtagPlatform[] = [
  {
    id: "youtube",
    name: "YouTube Shorts",
    setSize: 5,
    rule: "Up to 3 hashtags show by the title. Over 60 and YouTube ignores all of them.",
    where: "Put the first 3 in the title or at the top of the description. They're the ones YouTube can show by the title.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    setSize: 5,
    rule: "No published limit. Hashtags count toward your caption length.",
    where: "At the end of the caption, after the sentence that says what the video is.",
  },
  {
    id: "instagram",
    name: "Instagram Reels",
    setSize: 5,
    rule: "5 hashtags per reel, caption and first comment together.",
    where: "In the caption. A first comment doesn't add more slots.",
  },
];

export const PLATFORM_BY_ID: Record<HashtagPlatformId, HashtagPlatform> = Object.fromEntries(HASHTAG_PLATFORMS.map((p) => [p.id, p])) as Record<
  HashtagPlatformId,
  HashtagPlatform
>;

/** YouTube's own threshold: more than this and every hashtag on the video is ignored. */
export const YOUTUBE_HASHTAG_IGNORE_OVER = 60;
/** How many hashtags YouTube can show by a video's title. */
export const YOUTUBE_HASHTAGS_SHOWN = 3;
/** Instagram's cap per post or reel. */
export const INSTAGRAM_HASHTAG_CAP = 5;

/** Tags the generator never suggests: they describe nothing about the video. */
export const REACH_TAGS = ["#fyp", "#foryou", "#foryoupage", "#viral", "#trending", "#explore", "#reels", "#explorepage", "#shorts"];

export const HASHTAG_TOPIC_MIN = 3;
export const HASHTAG_TOPIC_MAX = 160;
export const HASHTAG_MAX_LENGTH = 30;
export const HASHTAG_TOTAL = HASHTAG_TIERS.reduce((n, t) => n + t.count, 0);

export type GeneratedHashtags = {
  specific: string[];
  community: string[];
  broad: string[];
  /** A widely used TikTok community tag for this kind of video (#BookTok), if one exists. */
  tiktok: string | null;
  /** The Instagram equivalent (#bookstagram), if one exists. */
  instagram: string | null;
};

/** One platform's ready-to-paste set, built from the tiers. */
export type PlatformSet = { platform: HashtagPlatformId; tags: string[]; lead: number };

/**
 * The set the tool hands over per platform: two specific tags, two community
 * tags (one swapped for the platform's own community tag when there is one)
 * and one broad tag, in that order, so the most descriptive tags come first.
 * For YouTube the first three are the ones that can show by the title.
 */
export function buildPlatformSet(tags: GeneratedHashtags, platform: HashtagPlatformId): PlatformSet {
  const [s1, s2] = tags.specific;
  const [c1, c2] = tags.community;
  const [b1] = tags.broad;
  const own = platform === "tiktok" ? tags.tiktok : platform === "instagram" ? tags.instagram : null;
  const picked = [s1, s2, c1, own ?? c2, b1].filter((t): t is string => Boolean(t));
  const unique = picked.filter((t, i) => picked.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);
  return { platform, tags: unique.slice(0, PLATFORM_BY_ID[platform].setSize), lead: platform === "youtube" ? YOUTUBE_HASHTAGS_SHOWN : 0 };
}

/**
 * Turns whatever the model or a visitor wrote into one valid hashtag: a single
 * #, no spaces or punctuation, words joined in CamelCase so they read (and
 * screen readers say them) as words. Returns null when nothing usable is left.
 */
export function normalizeHashtag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const words = raw
    .replace(/^#+/, "")
    .split(/[^\p{L}\p{N}_]+/u)
    .filter(Boolean);
  if (!words.length) return null;
  const joined =
    words.length === 1
      ? words[0]
      : words.map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join("");
  if (joined.length < 2 || joined.length > HASHTAG_MAX_LENGTH || /^\d+$/.test(joined)) return null;
  return `#${joined}`;
}

/**
 * What the tool shows before the first run: a real set for one example,
 * written to the same rules as the generator, so the page is useful and
 * crawlable before anyone types. Also the generator's few-shot example.
 */
export const EXAMPLE_HASHTAG_TOPIC = "Budget meal prep for the whole week in one hour";
export const EXAMPLE_HASHTAGS: GeneratedHashtags = {
  specific: ["#MealPrep", "#BudgetMealPrep", "#MealPrepIdeas", "#OneHourMealPrep"],
  community: ["#MealPrepSunday", "#BudgetCooking", "#CheapEats", "#StudentMeals"],
  broad: ["#Cooking", "#EasyRecipes"],
  tiktok: "#FoodTok",
  instagram: "#Foodstagram",
};

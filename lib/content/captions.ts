// Caption styles, platform rules and example set for the Caption Generator
// (/tools/caption-generator). The API prompt, the tool UI and the tool page all
// read from here, so a style's job and a platform's limit never drift apart.
//
// Sources (checked 2026-10-22):
// - Instagram: captions up to 2,200 characters; 5 hashtags per post or reel
//   since December 2025 (see ./hashtags.ts). Public posts from professional
//   accounts can appear in Google and Bing results since July 10, 2025.
// - TikTok: the Content Posting API (used by scheduling tools, including
//   CreatVid's own TikTok target in app/dashboard/schedule-post/actions.ts)
//   caps captions at 2,200 characters. The app accepts longer captions on many
//   accounts, but TikTok publishes no single in-app number.
// - Neither app documents where the caption is cut off with "more". The
//   PREVIEW figures below are rules of thumb, shown in the UI as estimates.

export type CaptionStyleId = "context" | "question" | "save" | "detail" | "take" | "short";

export type CaptionStyle = {
  id: CaptionStyleId;
  name: string;
  /** What the style does, one line (tool page + result chips). */
  job: string;
  /** When to pick it (tool page). */
  bestFor: string;
  /** Instruction for the model. */
  rule: string;
};

export const CAPTION_STYLES: CaptionStyle[] = [
  {
    id: "context",
    name: "Say what it is",
    job: "Names the subject in the words people search.",
    bestFor: "How-tos, reviews, recipes, places: anything someone might type into the search bar.",
    rule: "One or two plain sentences that say exactly what the video is, using the words someone would type into TikTok or Instagram search. The subject comes in the first five words. No teasing.",
  },
  {
    id: "question",
    name: "Comment question",
    job: "A question viewers can answer in a few words.",
    bestFor: "Videos with an obvious choice or opinion in them: favorites, rankings, this-or-that.",
    rule: "One short line of context, then a specific question that any viewer can answer in a few words from their own taste or experience, ending with a question mark. Offer two or three concrete options when it helps. Never 'Thoughts?', 'Agree?' or 'What do you think?'.",
  },
  {
    id: "save",
    name: "Save for later",
    job: "The video's steps or points, written down to keep.",
    bestFor: "Tutorials, lists and recipes people will want to come back to.",
    rule: "A short opening line that names the payoff, then 3 to 5 numbered lines (1. 2. 3.) recapping the steps or points the video covers, one per line, each under 60 characters. Only steps that follow from the topic itself; never invent quantities, prices or results you'd have to look up.",
  },
  {
    id: "detail",
    name: "Extra detail",
    job: "One useful thing the video didn't have time for.",
    bestFor: "Short videos where the caption can add the tip, warning or context that got cut.",
    rule: "Lead with 'The part the video skips:' or a similar plain opener, then one genuinely useful tip, caveat or piece of context about the topic in one or two sentences. It must be true and general knowledge, not a personal story.",
  },
  {
    id: "take",
    name: "Your take",
    job: "A clear opinion people can agree or argue with.",
    bestFor: "Comparisons, reviews and anything with two camps.",
    rule: "Take a side that a reasonable viewer could disagree with (X beats Y, skip X, X is overrated, do X first), in one or two sentences, with the reason. A neutral or agreeable statement is not a take. Opinionated but fair: no insults, no attacks on groups or real people, no claims presented as facts that need a source.",
  },
  {
    id: "short",
    name: "Short & punchy",
    job: "Under 60 characters, when the video says it all.",
    bestFor: "Visual videos, jokes and trends where a long caption would get in the way.",
    rule: "One line, 60 characters or fewer. A label, a deadpan line or a blunt claim that still makes sense on its own.",
  },
];

export const CAPTION_STYLE_BY_ID: Record<CaptionStyleId, CaptionStyle> = Object.fromEntries(CAPTION_STYLES.map((s) => [s.id, s])) as Record<
  CaptionStyleId,
  CaptionStyle
>;

export const CAPTION_TONES = [
  { id: "friendly", label: "Friendly", rule: "Warm and conversational, like a message to a friend." },
  { id: "funny", label: "Funny", rule: "Dry and playful. The joke must still say what the video is." },
  { id: "expert", label: "Expert", rule: "Clear and confident, like a good teacher. No jargon." },
  { id: "bold", label: "Bold", rule: "Short sentences, strong verbs, no hedging." },
] as const;

export type CaptionToneId = (typeof CAPTION_TONES)[number]["id"];

export const CAPTION_EMOJI_OPTIONS = [
  { id: "none", label: "No emojis", rule: "Use no emojis at all." },
  { id: "few", label: "A few", rule: "Put one emoji in at least three of the captions, where it adds meaning or tone. Two at most in any caption, never one per line, never a row of them." },
] as const;

export type CaptionEmojiId = (typeof CAPTION_EMOJI_OPTIONS)[number]["id"];

export type CaptionPlatformId = "tiktok" | "instagram";

export type CaptionPlatform = {
  id: CaptionPlatformId;
  name: string;
  /** Characters that safely post anywhere on this platform. */
  limit: number;
  /** Rough count shown before "more" in the feed (an estimate, not a documented number). */
  preview: number;
  /** The platform's limit, stated as plainly as the platform states it. */
  rule: string;
  /** Where hashtags go, and how many. */
  hashtags: string;
};

export const CAPTION_PLATFORMS: CaptionPlatform[] = [
  {
    id: "tiktok",
    name: "TikTok",
    limit: 2200,
    preview: 100,
    rule: "2,200 characters through TikTok's posting API, which scheduling tools use. The app takes longer captions on many accounts.",
    hashtags: "3 to 5 at the end. TikTok publishes no hashtag limit, but they count toward the caption.",
  },
  {
    id: "instagram",
    name: "Instagram Reels",
    limit: 2200,
    preview: 125,
    rule: "2,200 characters per caption.",
    hashtags: "5 at most since December 2025, and a first comment doesn't add more.",
  },
];

export const CAPTION_PLATFORM_BY_ID: Record<CaptionPlatformId, CaptionPlatform> = Object.fromEntries(CAPTION_PLATFORMS.map((p) => [p.id, p])) as Record<
  CaptionPlatformId,
  CaptionPlatform
>;

export const CAPTION_TOPIC_MIN = 3;
export const CAPTION_TOPIC_MAX = 200;
/** Longest caption the generator keeps. Far under both platforms' limits on purpose. */
export const CAPTION_MAX_LENGTH = 500;
export const CAPTION_SHORT_MAX = 60;
export const CAPTION_COUNT = CAPTION_STYLES.length;

export type GeneratedCaption = { style: CaptionStyleId; text: string };

/**
 * Splits a caption at roughly where the feed cuts it off: the first line break,
 * or the last word boundary before the platform's preview length. Returns the
 * visible part and the rest (empty when the whole caption shows).
 */
export function splitAtPreview(text: string, platform: CaptionPlatformId): { shown: string; hidden: string } {
  const limit = CAPTION_PLATFORM_BY_ID[platform].preview;
  const lineBreak = text.indexOf("\n");
  if (lineBreak !== -1 && lineBreak <= limit) {
    return { shown: text.slice(0, lineBreak), hidden: text.slice(lineBreak) };
  }
  if (text.length <= limit) return { shown: text, hidden: "" };
  const space = text.lastIndexOf(" ", limit);
  const at = space > limit * 0.6 ? space : limit;
  return { shown: text.slice(0, at), hidden: text.slice(at) };
}

/**
 * What the tool shows before the first run: a real set for one example, written
 * to the same rules (and in the same style order) as the generator, so the page
 * is useful and crawlable before anyone types. Also the generator's few-shot
 * example.
 */
export const EXAMPLE_CAPTION_TOPIC = "5-minute overnight oats for busy mornings";
export const EXAMPLE_CAPTIONS: GeneratedCaption[] = [
  { style: "context", text: "5-minute overnight oats for busy mornings. Mix it tonight, eat it cold tomorrow, no cooking and no alarm-clock breakfast." },
  { style: "question", text: "Same oats, three toppings. Which one are you adding first: peanut butter and banana, berries, or cinnamon apple?" },
  {
    style: "save",
    text: "Save this for Sunday night:\n1. Half a cup of rolled oats\n2. Half a cup of milk\n3. A spoon of yogurt and chia seeds\n4. Stir, lid on, fridge overnight",
  },
  { style: "detail", text: "The part the video skips: stir the jar again after five minutes. Chia seeds clump if you only mix them once." },
  { style: "take", text: "Overnight oats are better cold. Heating them up loses the creamy texture you waited all night for." },
  { style: "short", text: "Breakfast, sorted last night." },
];

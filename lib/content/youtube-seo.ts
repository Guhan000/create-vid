import { YOUTUBE_LIMITS } from "./descriptions";

// Figures and YouTube quotes for "YouTube SEO: How to Rank Videos in Search"
// (/blog/youtube-seo). The post's blocks read from here; the limits come from
// ./descriptions.ts so the post and the description generator can't disagree.
//
// Sources (checked 2026-10-25):
// - YouTube Help "How YouTube search works" (support.google.com/youtube/answer/16090438):
//   relevance, engagement and quality, quoted below; search and watch history
//   may be considered; no payment for organic placement.
// - YouTube Help "Add tags to your videos" (support.google.com/youtube/answer/146402):
//   title, thumbnail and description are "more important pieces of metadata";
//   tags "play a minimal role", useful for common misspellings.
// - YouTube Help "Tips for video descriptions" (answer/12948449), "Video
//   chapters" (answer/9884579), "Use hashtags" (answer/6390658).
// - YouTube Help "Explore trends on YouTube" (answer/11962757): Analytics >
//   Trends tab, Top searches over the last 28 days, content gaps.
// - Google Search Central, video structured data: key moments can come from
//   timestamps in a YouTube description.
// - YouTube Data API, videos resource: tags capped at 500 characters, commas
//   count, a tag with a space counts its implied quotation marks.

export const SEARCH_SIGNALS = [
  {
    id: "relevance",
    name: "Relevance",
    quote: "how well the title, tags, description, and video content match your search query",
    control: ["The phrase in your title and first description line", "Saying it out loud early in the video", "One clear topic per video"],
  },
  {
    id: "engagement",
    name: "Engagement",
    quote: "overall user engagement, such as the watch time of a particular video for a particular query",
    control: ["Answering the search quickly, without a long intro", "A title and thumbnail the video lives up to", "Chapters so viewers can jump to their answer"],
  },
  {
    id: "quality",
    name: "Quality",
    quote: "which channels demonstrate expertise, authoritativeness, and trustworthiness on a given topic",
    control: ["Many videos on one subject, not one on everything", "Playlists that group them", "Original work, with sources named"],
  },
] as const;

export type LedgerWeight = "More important" | "Named in ranking" | "Helps viewers" | "Minimal" | "A label";

export const METADATA_LEDGER: { field: string; weight: LedgerWeight; says: string; limit: string; doThis: string }[] = [
  {
    field: "Title",
    weight: "More important",
    says: "Title, thumbnail and description are \"more important pieces of metadata\" for discovery.",
    limit: `${YOUTUBE_LIMITS.title} characters`,
    doThis: "Main phrase near the front, worded the way people say it.",
  },
  {
    field: "Thumbnail",
    weight: "More important",
    says: "Named in the same sentence as the title and description.",
    limit: "16:9 image",
    doThis: "Show the subject or the result; add what the title doesn't say.",
  },
  {
    field: "Description",
    weight: "More important",
    says: "Use the opening lines to \"describe your video\", and give every video a unique one.",
    limit: `${YOUTUBE_LIMITS.description.toLocaleString("en-US")} characters`,
    doThis: "Main phrase in the first sentence, once. Summary, chapters, links below.",
  },
  {
    field: "What you say",
    weight: "Named in ranking",
    says: "Relevance looks at how well the \"video content\" matches the search.",
    limit: "None",
    doThis: "Say the main phrase in the first 30 seconds. Fix auto-captions that misspell it.",
  },
  {
    field: "Chapters",
    weight: "Helps viewers",
    says: "Help viewers skip to the parts they want. Google Search can show them as key moments.",
    limit: `0:00 first, ${YOUTUBE_LIMITS.chaptersMin}+, ${YOUTUBE_LIMITS.chapterMinSeconds}s each`,
    doThis: "Name each chapter with the words someone would search for that part.",
  },
  {
    field: "Tags",
    weight: "Minimal",
    says: "\"Play a minimal role\". Useful when the topic is commonly misspelled.",
    limit: `${YOUTUBE_LIMITS.tags} characters in total`,
    doThis: "The main phrase and its common misspellings. Then stop.",
  },
  {
    field: "Hashtags",
    weight: "A label",
    says: `Up to ${YOUTUBE_LIMITS.hashtagsShown} show by the title. Over ${YOUTUBE_LIMITS.hashtagsIgnoredOver} and all are ignored.`,
    limit: `${YOUTUBE_LIMITS.hashtagsShown} visible`,
    doThis: "One to three that name the topic, in the description.",
  },
];

/** One video, four candidate phrases. */
export const PHRASE_TEST = {
  video: "A 20-minute video cooking five lunches for the week on a tight budget",
  phrases: [
    {
      phrase: "meal prep",
      verdict: "Too broad",
      tone: "warn" as const,
      why: "Ideas, containers, weight loss, a beginner's guide: the people typing this want different videos, and yours answers one of them.",
    },
    {
      phrase: "cheap meal prep for the week",
      verdict: "Main phrase",
      tone: "good" as const,
      why: "One task, one promise, and the video delivers all of it. This goes in the title and the first description line.",
    },
    {
      phrase: "meal prepping on a budget",
      verdict: "Same intent",
      tone: "neutral" as const,
      why: "The same search said differently. Use it once in the summary. Don't make a second video for it; the two would compete.",
    },
    {
      phrase: "meal prep cheap easy healthy best 2026",
      verdict: "Stuffing",
      tone: "bad" as const,
      why: "Nobody types this. In a title or description it reads as spam to viewers and to YouTube.",
    },
  ],
};

export const SEO_MYTHS: { myth: string; truth: string }[] = [
  {
    myth: "Put the keyword in the video's file name",
    truth: "None of YouTube's pages on search or metadata mention file names. It does no harm, but it isn't a lever.",
  },
  {
    myth: "Longer descriptions rank higher",
    truth: "YouTube asks for a unique description whose first lines describe the video. It gives no length rule beyond the 5,000 limit.",
  },
  {
    myth: "Ads or paid tools can lift you in organic search",
    truth: "YouTube says it \"doesn't accept payment for better placement within organic search results\". Ads appear as ads.",
  },
  {
    myth: "Everyone sees the same results",
    truth: "Search may use each viewer's search and watch history when it's turned on, so two people can see different rankings for the same words.",
  },
  {
    myth: "Shorts don't show up in search",
    truth: "They do, and since January 2026 viewers can filter search to Shorts only. On a Short, the title does most of the work.",
  },
];

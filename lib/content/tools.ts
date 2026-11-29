import { WYR_QUESTION_TOTAL } from "./would-you-rather";

// Registry of the free tools under /tools. The index page, the sitemap, the
// footer and related-content links all read from here, so adding a tool is
// one entry plus its page in app/tools/<slug>/.

export type ToolStatus = "live" | "soon";

export type ToolEntry = {
  slug: string;
  name: string;
  /** One line for cards. */
  summary: string;
  category: "Story tools" | "Writing" | "Channel growth" | "Video tools";
  status: ToolStatus;
  /** Calls our API (an LLM) instead of running entirely in the browser. */
  runsOnServer?: boolean;
  /** Last material change to the page (YYYY-MM-DD), used as the sitemap lastmod. Live tools only. */
  updatedAt?: string;
  /** Lucide icon name used by ToolIcon. */
  icon: "reddit" | "script" | "hook" | "calculator" | "message" | "idea" | "title" | "timer" | "moon" | "hash" | "film" | "caption" | "pulse" | "align" | "user" | "frame" | "image" | "split" | "play" | "book" | "wand" | "ratio";
};

export const TOOLS: ToolEntry[] = [
  {
    slug: "reddit-post-generator",
    updatedAt: "2026-10-06",
    name: "Reddit Post Generator",
    summary: "Make a Reddit-style post image for story videos. Edit every field, export a transparent PNG.",
    category: "Story tools",
    status: "live",
    icon: "reddit",
  },
  {
    slug: "youtube-shorts-script-generator",
    updatedAt: "2026-10-09",
    name: "Shorts Script Generator",
    summary: "A timed 30, 60 or 90 second narration script in five beats, with what to show on screen for each line.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "script",
  },
  {
    slug: "youtube-shorts-money-calculator",
    updatedAt: "2026-10-07",
    name: "Shorts Money Calculator",
    summary: "Estimate Shorts ad earnings from engaged views and where your viewers live, with a YPP eligibility check.",
    category: "Channel growth",
    status: "live",
    icon: "calculator",
  },
  {
    slug: "hook-generator",
    updatedAt: "2026-10-08",
    name: "Viral Hook Generator",
    summary: "Eight opening lines for your topic, one per proven hook pattern, each with on-screen text.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "hook",
  },
  {
    slug: "fake-text-message-generator",
    updatedAt: "2026-10-11",
    name: "Fake Text Message Generator",
    summary: "A text conversation for story videos: a 1080×1920 screen, transparent bubbles, or a ZIP with one frame per message.",
    category: "Story tools",
    status: "live",
    icon: "message",
  },
  {
    slug: "faceless-channel-ideas",
    updatedAt: "2026-10-10",
    name: "Faceless Channel Idea Generator",
    summary: "Three channel concepts from your interests, each with names, a ready video setup, monthly cost, likely Shorts pay and six first videos.",
    category: "Channel growth",
    status: "live",
    runsOnServer: true,
    icon: "idea",
  },
  {
    slug: "youtube-shorts-title-generator",
    updatedAt: "2026-10-11",
    name: "Shorts Title Generator",
    summary: "Eight titles for your Short, one per style, marked for search or the feed. Add your hook and none of them repeat it.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "title",
  },
  {
    slug: "tiktok-money-calculator",
    updatedAt: "2026-10-13",
    name: "TikTok Money Calculator",
    summary: "Estimate Creator Rewards pay from the views that actually count: videos over a minute, qualified views and program countries.",
    category: "Channel growth",
    status: "live",
    icon: "calculator",
  },
  {
    slug: "words-to-minutes-calculator",
    updatedAt: "2026-10-15",
    name: "Words to Minutes Calculator",
    summary: "Paste a script to see how long it takes to say, line by line, at five real speaking paces. Or turn a target length into a word count.",
    category: "Writing",
    status: "live",
    icon: "timer",
  },
  {
    slug: "bedtime-story-generator",
    updatedAt: "2026-10-18",
    name: "Bedtime Story Generator",
    summary: "An original story to read aloud tonight: your child as the hero, words for their age, 3 to 8 minutes long, with an ending that winds down.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "moon",
  },
  {
    slug: "video-ideas-generator",
    updatedAt: "2026-10-21",
    name: "Video Ideas Generator",
    summary: "Ten video ideas for your niche, one per proven Shorts format, each with a title, an opening line and what to show on screen.",
    category: "Channel growth",
    status: "live",
    runsOnServer: true,
    icon: "film",
  },
  {
    slug: "hashtag-generator",
    updatedAt: "2026-10-21",
    name: "Hashtag Generator",
    summary: "Five hashtags for your video, sized to each platform's rules for YouTube Shorts, TikTok and Instagram Reels, from specific to broad.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "hash",
  },
  {
    slug: "caption-generator",
    updatedAt: "2026-10-22",
    name: "Caption Generator",
    summary: "Six captions for your TikTok or Reel, one per style, with a preview of what shows before \"more\" and no #fyp filler.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "caption",
  },
  {
    slug: "engagement-rate-calculator",
    updatedAt: "2026-10-23",
    name: "Engagement Rate Calculator",
    summary: "One video's engagement rate by views, reach and followers, compared like for like with 2026 TikTok, Reels and Shorts studies.",
    category: "Channel growth",
    status: "live",
    icon: "pulse",
  },
  {
    slug: "youtube-description-generator",
    updatedAt: "2026-10-25",
    name: "YouTube Description Generator",
    summary: "A description for your video or Short with three opening lines to pick from, chapters checked against YouTube's rules and a 5,000 limit counter.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "align",
  },
  {
    slug: "bio-generator",
    updatedAt: "2026-10-27",
    name: "Bio Generator",
    summary: "Six Instagram or TikTok bios in one run, previewed on a profile and counted against each app's limit: 150 characters or 80.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "user",
  },
  {
    slug: "safe-zone-checker",
    updatedAt: "2026-10-27",
    name: "Safe Zone Checker",
    summary: "See what TikTok, Reels and Shorts cover on your vertical video, check a caption or logo on all three at once, and download 1080×1920 templates.",
    category: "Video tools",
    status: "live",
    icon: "frame",
  },
  {
    slug: "youtube-thumbnail-preview",
    updatedAt: "2026-10-28",
    name: "YouTube Thumbnail Preview",
    summary: "See your thumbnail on Home, Search, Up next and the phone feed in dark or light mode, compare up to three, and check it against YouTube's 2026 rules.",
    category: "Video tools",
    status: "live",
    icon: "image",
  },
  {
    slug: "aspect-ratio-calculator",
    updatedAt: "2026-11-17",
    name: "Aspect Ratio Calculator",
    summary: "Find any size's aspect ratio, resize without stretching, and see what a 16:9 to 9:16 crop or fit keeps, with the ffmpeg command for it.",
    category: "Video tools",
    status: "live",
    icon: "ratio",
  },
  {
    slug: "would-you-rather-generator",
    updatedAt: "2026-10-30",
    name: "Would You Rather Generator",
    summary: `Shuffle ${WYR_QUESTION_TOTAL} hand-written would you rather questions or have AI write ten on any topic, then download each one as a 1080×1920 card for Shorts.`,
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "split",
  },
  {
    slug: "youtube-money-calculator",
    updatedAt: "2026-11-11",
    name: "YouTube Money Calculator",
    summary: "Estimate long-video ad earnings from your views, niche, viewers' countries and the time of year, with 2026 RPMs and a Partner Program check.",
    category: "Channel growth",
    status: "live",
    icon: "play",
  },
  {
    slug: "ai-story-generator",
    updatedAt: "2026-11-11",
    name: "AI Story Generator",
    summary: "An original short story in any genre, from a one-minute narration to a 1,500-word read, built on a five-beat plot with the ending you pick.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "book",
  },
  {
    slug: "ai-video-prompt-generator",
    updatedAt: "2026-11-12",
    name: "AI Video Prompt Generator",
    summary: "Three shot-ready prompts from one idea, with camera, light and sound, tuned for Seedance, Kling, Wan, Grok or P-Video.",
    category: "Video tools",
    status: "live",
    runsOnServer: true,
    icon: "wand",
  },
  {
    slug: "short-film-script-generator",
    updatedAt: "2026-11-23",
    name: "Short Film Script Generator",
    summary: "A shot-by-shot script for a 30, 60 or 90 second film: cast, framing, dialogue that fits each shot, and sound.",
    category: "Writing",
    status: "live",
    runsOnServer: true,
    icon: "film",
  },
  {
    slug: "retention-calculator",
    updatedAt: "2026-11-29",
    name: "Audience Retention Calculator",
    summary: "Average percentage viewed from watch time on YouTube, Shorts, TikTok or Reels, plus where viewers drop off and the edit to try first.",
    category: "Channel growth",
    status: "live",
    icon: "pulse",
  },
];

export const LIVE_TOOLS = TOOLS.filter((t) => t.status === "live");

export function getTool(slug: string): ToolEntry {
  const tool = TOOLS.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}

export function toolPath(slug: string): string {
  return `/tools/${slug}`;
}

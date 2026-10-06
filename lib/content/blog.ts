import { contentAssetUrl } from "./assets";
import type { AuthorId } from "./authors";

// Registry of blog posts. Each entry's body lives in content/blog/<slug>.mdx;
// everything listed here (cards, metadata, JSON-LD, sitemap) is read without
// loading the MDX.

export type BlogCategory = "How-to" | "Comparisons" | "Ideas" | "Money";

export type BlogPost = {
  slug: string;
  title: string;
  /** Short label for nav lists (footer). */
  shortTitle: string;
  /** Meta description and card summary (~155 chars). */
  description: string;
  /** Longer standfirst under the H1. */
  dek: string;
  category: BlogCategory;
  keywords: string[];
  author: AuthorId;
  /** ISO dates (YYYY-MM-DD). */
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  /** Header media: a looping clip with its poster (absolute URLs, see ./assets.ts). */
  cover: { video: string; poster: string; alt: string };
  /** 1200x630 social preview, file name in tools-assets/og/ (see ./assets.ts). */
  ogImage: string;
  /** Tools this post embeds or points to. */
  tools: string[];
  /** Mode page the post sells. */
  modePath: string;
  faqs: { q: string; a: string }[];
};

export const POSTS: BlogPost[] = [
  {
    slug: "horror-story-ideas",
    title: "50 Horror Story Ideas for TikTok & Shorts (With Hooks)",
    shortTitle: "50 horror story ideas",
    description:
      "50 original horror story ideas for TikTok and YouTube Shorts, each with a ready-to-use opening line. Plus how to pick the ones worth filming.",
    dek: "Fifty original premises for short horror videos, grouped by setting, each with an opening line you can use as it is. Then a quick way to tell which ones will hold an audience.",
    category: "Ideas",
    keywords: [
      "horror story ideas",
      "scary story ideas for tiktok",
      "horror story ideas for youtube shorts",
      "short horror story ideas",
      "creepy story ideas",
    ],
    author: "author",
    publishedAt: "2026-10-07",
    updatedAt: "2026-10-07",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/horror-story-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/horror-story-ideas/cover.webp"),
      alt: "Horror story opening lines typing out one by one on a dark screen",
    },
    ogImage: "blog-horror-story-ideas.jpg",
    tools: ["reddit-post-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I use stories from r/nosleep in my videos?",
        a: "Not without permission. Those stories belong to their authors, and many have been published or optioned. Message the author and ask, credit them in the video, or write an original story in the same style.",
      },
      {
        q: "How do I come up with my own horror ideas?",
        a: "Start with a place you know and change one thing about it. Your commute, your office, your phone. The more ordinary the setting, the more the single wrong detail stands out.",
      },
      {
        q: "How many horror videos should I post a week?",
        a: "Most growing horror channels post daily. Pick 7 ideas on Sunday, write them in one sitting and generate them in a batch so you never post in a hurry.",
      },
      {
        q: "What if an idea flops?",
        a: "Change the opening line before you give up on the premise. The same story often does far better with a hook that shows the wrong detail in the first sentence.",
      },
    ],
  },
  {
    slug: "how-to-make-reddit-story-videos",
    title: "How to Make Reddit Story Videos for TikTok & Shorts (2026 Guide)",
    shortTitle: "How to make Reddit story videos",
    description:
      "Step-by-step: find a Reddit story, make the post image, add voiceover, captions and gameplay, and post it. Free Reddit post generator included.",
    dek: "The format is simple: a Reddit post on screen, a voice reading it, big captions and gameplay underneath. Here's how to make one that people watch to the end, by hand or in a couple of minutes.",
    category: "How-to",
    keywords: [
      "how to make reddit story videos",
      "reddit story video",
      "reddit story video maker",
      "reddit stories tiktok",
      "minecraft parkour reddit story",
    ],
    author: "author",
    publishedAt: "2026-10-06",
    updatedAt: "2026-10-06",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/reddit-story-videos/anatomy.mp4"),
      poster: contentAssetUrl("blog/reddit-story-videos/anatomy.webp"),
      alt: "A Reddit-style post pops up over gameplay, then captions read the story word by word",
    },
    ogImage: "blog-reddit-story-videos.jpg",
    tools: ["reddit-post-generator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "Is it allowed to use Reddit stories in videos?",
        a: "Posts belong to the people who wrote them. The safest route is to rewrite the story in your own words, change names and details, or write an original story in the same style. Don't show real usernames.",
      },
      {
        q: "Can Reddit story channels be monetized?",
        a: "Yes, but YouTube and TikTok demonetize channels that only re-upload or read other people's text with no added value. Rewritten or original stories, your own pacing, voice and edits are what count as your own work.",
      },
      {
        q: "How long should a Reddit story video be?",
        a: "60–90 seconds works best for Shorts and TikTok. Long stories can be split into parts, with a cliffhanger at the end of each part.",
      },
      {
        q: "What gameplay works best under Reddit stories?",
        a: "Minecraft parkour and Subway Surfers are the classics because they move constantly without being distracting. GTA driving suits crime or revenge stories.",
      },
    ],
  },
];

export function getPost(slug: string): BlogPost | undefined {
  return POSTS.find((p) => p.slug === slug);
}

export function postPath(slug: string): string {
  return `/blog/${slug}`;
}

/** Newest first. */
export function sortedPosts(): BlogPost[] {
  return [...POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function formatPostDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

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

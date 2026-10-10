// Registry of the free tools under /tools. The index page, the sitemap, the
// footer and related-content links all read from here, so adding a tool is
// one entry plus its page in app/tools/<slug>/.

export type ToolStatus = "live" | "soon";

export type ToolEntry = {
  slug: string;
  name: string;
  /** One line for cards. */
  summary: string;
  category: "Story tools" | "Writing" | "Channel growth";
  status: ToolStatus;
  /** Calls our API (an LLM) instead of running entirely in the browser. */
  runsOnServer?: boolean;
  /** Last material change to the page (YYYY-MM-DD), used as the sitemap lastmod. Live tools only. */
  updatedAt?: string;
  /** Lucide icon name used by ToolIcon. */
  icon: "reddit" | "script" | "hook" | "calculator" | "message" | "idea";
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
    name: "Fake Text Message Generator",
    summary: "Chat screenshots for text-story videos, in an iMessage-style layout.",
    category: "Story tools",
    status: "soon",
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

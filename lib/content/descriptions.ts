// Formats, opening styles, YouTube's description and chapter rules, and the
// example set for the YouTube Description Generator
// (/tools/youtube-description-generator). The API prompt, the tool UI, the tool
// page and the YouTube SEO post all read from here, so a rule and the check
// that enforces it never drift apart.
//
// Sources (checked 2026-10-25):
// - YouTube Help "Edit video settings" (support.google.com/youtube/answer/57404):
//   titles up to 100 characters, descriptions up to 5,000 characters, no
//   invalid characters.
// - YouTube Data API, videos resource (developers.google.com/youtube/v3/docs/videos):
//   snippet.description is capped at 5,000 *bytes* and may not contain < or >.
//   Scheduling tools (CreatVid's included) upload through this API.
// - YouTube Help "Tips for video descriptions" (support.google.com/youtube/answer/12948449):
//   viewers see the start before "more", so the first lines should describe
//   the video; give every video a unique description; feature 1-2 main words
//   in both the title and the description; chapters help viewers skip around
//   longer videos.
// - YouTube Help "Video chapters" (support.google.com/youtube/answer/9884579):
//   the first timestamp is 00:00, at least three timestamps in ascending
//   order, each chapter at least 10 seconds long.
// - Links in Shorts descriptions and comments stopped being clickable from
//   August 31, 2023 (YouTube announcement, reported by TechCrunch and
//   Tubefilter). Long-form descriptions keep clickable links.
// - Neither YouTube page says how many characters show before "more" or in a
//   search result. SEARCH_PREVIEW below is a rule of thumb, shown as an estimate.

export type DescriptionFormatId = "long" | "short";

export type DescriptionFormat = {
  id: DescriptionFormatId;
  name: string;
  /** Longest opening the generator keeps. */
  openingMax: number;
  /** Longest summary the generator keeps. */
  summaryMax: number;
  /** How many "in this video" points the generator writes. */
  points: number;
  /** Instruction for the model. */
  rule: string;
};

export const DESCRIPTION_FORMATS: DescriptionFormat[] = [
  {
    id: "long",
    name: "Long video",
    openingMax: 220,
    summaryMax: 420,
    points: 4,
    rule: "A regular horizontal YouTube video. The description is read on the watch page and in search, so it can carry a short summary and a list of what the video covers.",
  },
  {
    id: "short",
    name: "Short",
    openingMax: 160,
    summaryMax: 220,
    points: 0,
    rule: "A YouTube Short. Most viewers only see the title in the feed and open the description to learn more, so it stays brief: what the Short is and one useful line.",
  },
];

export const DESCRIPTION_FORMAT_BY_ID: Record<DescriptionFormatId, DescriptionFormat> = Object.fromEntries(
  DESCRIPTION_FORMATS.map((f) => [f.id, f]),
) as Record<DescriptionFormatId, DescriptionFormat>;

export type OpeningStyleId = "search" | "question" | "result";

export const OPENING_STYLES: { id: OpeningStyleId; name: string; job: string; rule: string }[] = [
  {
    id: "search",
    name: "Search phrase",
    job: "Leads with the words people type.",
    rule: "Starts with the main search phrase, worded as a natural sentence, then says exactly what the video covers. Plain, no teasing.",
  },
  {
    id: "question",
    name: "Viewer's problem",
    job: "Opens with the question the viewer came with.",
    rule: "Opens with the specific problem or question that makes someone search for this video, then promises the answer. The main search phrase appears in the first or second sentence.",
  },
  {
    id: "result",
    name: "End result",
    job: "Leads with what they'll know or be able to do.",
    rule: "Leads with what the viewer will be able to do or know by the end, concretely. The main search phrase appears in the first sentence.",
  },
];

export const OPENING_STYLE_BY_ID: Record<OpeningStyleId, (typeof OPENING_STYLES)[number]> = Object.fromEntries(
  OPENING_STYLES.map((s) => [s.id, s]),
) as Record<OpeningStyleId, (typeof OPENING_STYLES)[number]>;

/** YouTube's limits, as YouTube states them. */
export const YOUTUBE_LIMITS = {
  title: 100,
  /** Characters in YouTube Studio. */
  description: 5000,
  /** Bytes through the YouTube Data API, which scheduling tools use. */
  descriptionBytes: 5000,
  /** Characters across all tags, counting commas and the quotes around tags with spaces. */
  tags: 500,
  hashtagsShown: 3,
  hashtagsIgnoredOver: 60,
  chaptersMin: 3,
  chapterMinSeconds: 10,
} as const;

/** Rough number of characters a search result shows (an estimate, not a documented number). */
export const SEARCH_PREVIEW = 150;

export const DESCRIPTION_TOPIC_MIN = 3;
export const DESCRIPTION_TOPIC_MAX = 300;
export const DESCRIPTION_KEYWORD_MAX = 60;
export const DESCRIPTION_POINT_MAX = 90;
export const DESCRIPTION_CTA_MAX = 140;
export const DESCRIPTION_LINKS_MAX = 600;

export type GeneratedOpening = { style: OpeningStyleId; text: string };

export type GeneratedDescription = {
  openings: GeneratedOpening[];
  summary: string;
  points: string[];
  cta: string;
};

/* ── Chapters ────────────────────────────────────────────────────────── */

export type Chapter = { seconds: number; label: string };

export type ChapterCheck = {
  chapters: Chapter[];
  /** Plain-language problems, in line order. Empty when YouTube will accept the list. */
  issues: string[];
};

const STAMP = /^\s*((?:\d{1,2}:)?\d{1,3}:\d{2})(?:\s*[-–—|:.)]\s*|\s+|$)(.*)$/;

function toSeconds(stamp: string): number | null {
  const parts = stamp.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return null;
  const [h, m, s] = parts.length === 3 ? parts : [0, parts[0], parts[1]];
  if (s > 59 || (parts.length === 3 && m > 59)) return null;
  return h * 3600 + m * 60 + s;
}

export function formatStamp(seconds: number, withHours: boolean): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return withHours ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${h * 60 + m}:${s}`;
}

/** Strips the two characters YouTube rejects in descriptions. */
export function stripInvalid(text: string): string {
  return text.replace(/[<>]/g, "");
}

/**
 * Reads one chapter per line ("1:30 Picking the soil") and checks the list
 * against YouTube's rules. Blank lines are skipped; the last chapter's length
 * can't be checked without the video's duration.
 */
export function checkChapters(text: string): ChapterCheck {
  const chapters: Chapter[] = [];
  const issues: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // A broken first line already has its own message; don't add "start at 0:00" on top.
  let firstLineBad = false;
  lines.forEach((line, i) => {
    const flag = (): void => {
      if (i === 0) firstLineBad = true;
    };
    const match = STAMP.exec(line);
    if (!match) {
      flag();
      issues.push(`Line ${i + 1} doesn't start with a timestamp like 1:30.`);
      return;
    }
    const seconds = toSeconds(match[1]);
    if (seconds === null) {
      flag();
      issues.push(`${match[1]} isn't a real time. Seconds and minutes go up to 59.`);
      return;
    }
    const label = stripInvalid(match[2]).trim();
    if (!label) {
      flag();
      issues.push(`${match[1]} needs a chapter name after the timestamp.`);
      return;
    }
    chapters.push({ seconds, label });
  });
  if (!chapters.length) return { chapters, issues };
  if (chapters[0].seconds !== 0 && !firstLineBad) issues.push("The first chapter has to start at 0:00.");
  for (let i = 1; i < chapters.length; i++) {
    const gap = chapters[i].seconds - chapters[i - 1].seconds;
    if (gap <= 0) {
      issues.push(`"${chapters[i].label}" doesn't come after the chapter above it. Timestamps have to go up.`);
    } else if (gap < YOUTUBE_LIMITS.chapterMinSeconds) {
      issues.push(`"${chapters[i - 1].label}" is only ${gap} seconds long. Each chapter needs at least ${YOUTUBE_LIMITS.chapterMinSeconds}.`);
    }
  }
  if (chapters.length < YOUTUBE_LIMITS.chaptersMin) {
    issues.push(`YouTube needs at least ${YOUTUBE_LIMITS.chaptersMin} chapters to show them. You have ${chapters.length}.`);
  }
  return { chapters, issues };
}

/* ── Assembly ────────────────────────────────────────────────────────── */

export type DescriptionParts = {
  format: DescriptionFormatId;
  opening: string;
  summary: string;
  points: string[];
  /** Only used when the list passed checkChapters with no issues. */
  chapters: Chapter[];
  /** Pasted by the visitor, one per line. Long videos only. */
  links: string;
  cta: string;
};

/** The description in the order YouTube viewers read it, ready to paste. */
export function buildDescription(p: DescriptionParts): string {
  const blocks: string[] = [p.opening.trim()];
  if (p.summary.trim()) blocks.push(p.summary.trim());
  if (p.format === "long") {
    if (p.points.length) blocks.push(["In this video:", ...p.points.map((pt) => `- ${pt}`)].join("\n"));
    if (p.chapters.length) {
      const withHours = p.chapters.some((c) => c.seconds >= 3600);
      blocks.push(["Chapters:", ...p.chapters.map((c) => `${formatStamp(c.seconds, withHours)} ${c.label}`)].join("\n"));
    }
    const links = stripInvalid(p.links)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (links.length) blocks.push(links.join("\n"));
  }
  if (p.cta.trim()) blocks.push(p.cta.trim());
  return blocks.filter(Boolean).join("\n\n");
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Splits text at roughly where a search result stops showing it: the first
 * blank line or the last word boundary before SEARCH_PREVIEW characters.
 */
export function splitAtSearchPreview(text: string): { shown: string; hidden: string } {
  const para = text.indexOf("\n");
  if (para !== -1 && para <= SEARCH_PREVIEW) return { shown: text.slice(0, para), hidden: text.slice(para) };
  if (text.length <= SEARCH_PREVIEW) return { shown: text, hidden: "" };
  const space = text.lastIndexOf(" ", SEARCH_PREVIEW);
  const at = space > SEARCH_PREVIEW * 0.6 ? space : SEARCH_PREVIEW;
  return { shown: text.slice(0, at), hidden: text.slice(at) };
}

/* ── Example ─────────────────────────────────────────────────────────── */

/**
 * What the tool shows before the first run: one real set per format, written
 * to the same rules as the generator, so the page is useful and crawlable
 * before anyone types. The long one is also the generator's few-shot example.
 */
export const EXAMPLE_TOPIC = "How to repot a snake plant without damaging the roots";
export const EXAMPLE_KEYWORD = "how to repot a snake plant";
export const EXAMPLE_CHAPTERS = [
  "0:00 Does it really need a bigger pot?",
  "0:48 Choosing the pot and the soil",
  "2:05 Getting it out in one piece",
  "3:20 Splitting off the pups",
  "4:35 The first watering",
].join("\n");

export const EXAMPLE_DESCRIPTIONS: Record<DescriptionFormatId, GeneratedDescription> = {
  long: {
    openings: [
      {
        style: "search",
        text: "How to repot a snake plant step by step, from spotting a root-bound pot to the first watering, without snapping leaves or rotting the roots.",
      },
      {
        style: "question",
        text: "Is your snake plant cracking its pot or tipping over? Here's how to repot a snake plant safely, and how to tell whether it really needs it.",
      },
      {
        style: "result",
        text: "By the end of this video you'll know how to repot a snake plant, split off its pups and water it so the roots don't rot.",
      },
    ],
    summary:
      "Snake plants like a snug pot, so repotting too early does more harm than good. We cover the signs it's time, a pot and soil that drain fast enough, and how to ease the plant out when the roots have wrapped around the pot.",
    points: [
      "The signs a snake plant has outgrown its pot",
      "Why the new pot should be only one size bigger",
      "A fast-draining soil mix you can make at home",
      "How to split the pups and replant them",
    ],
    cta: "Which plant should we repot next? Leave its name in the comments.",
  },
  short: {
    openings: [
      {
        style: "search",
        text: "Repotting a snake plant the safe way: one pot size up, fast-draining soil and a short wait before the first watering.",
      },
      {
        style: "question",
        text: "Snake plant cracking its pot? This is how to repot a snake plant without snapping a single leaf.",
      },
      {
        style: "result",
        text: "One pot size up, gritty soil, a few dry days after. That's how to repot a snake plant so it keeps growing.",
      },
    ],
    summary: "Snake plants prefer a tight pot, so only repot when the roots circle the bottom or the pot starts to bulge.",
    points: [],
    cta: "Subscribe for more houseplant care without the guesswork.",
  },
};

// Relative imports: the blog Remotion bundle (the cover) has no "@/" alias.
import { BENCHMARKS, ENGAGEMENT_STUDIES } from "../engagement-rates";
import { POOL_EXAMPLE, COUNTRY_RPM, SOURCES as SHORTS_PAY_SOURCES } from "../shorts-pay";
import { MARKET_RPM, RULES as TIKTOK_RULES, SOURCES as TIKTOK_PAY_SOURCES } from "../tiktok-pay";

// Figures for "Short-Form Video Statistics 2026" (/blog/short-form-video-statistics).
// The post's stat tables, the copy-citation buttons, the Dataset JSON-LD and
// the cover all read from here, so a number is only typed once.
//
// Rules: primary sources only (the company's own blog, earnings remarks,
// help pages, or the study's own page), each figure dated with the moment it
// describes. Where only a news report of a company statement exists, the
// source names the outlet and the statement's date. Creator-reported pay
// rates are labeled estimates. Engagement, pay and length figures are
// imported from the files that already verified them, so this page can't
// drift from the calculators and guides.
//
// Checked 2026-10-29:
// - YouTube Blog, Neal Mohan, "From the CEO: What's coming to YouTube in
//   2026" (Jan 21, 2026): 200B daily Shorts views, $100B+ paid in 4 years,
//   1M+ channels/day on AI creation tools (Dec), 6M+ daily autodub viewers.
// - Pew Research Center, "Americans' Social Media Use 2025" (Nov 20, 2025):
//   5,022 US adults, Feb 5 – Jun 18, 2025; frequency survey 5,123 adults,
//   Feb 24 – Mar 2, 2025.
// - Meta Q4 2025 earnings call prepared remarks (Jan 28, 2026): Reels US
//   watch time +30% YoY; ~10% of daily Reels views created in Edits.
// - Alphabet Q3 2025 earnings call (Oct 29, 2025), Sundar Pichai, as quoted
//   by Tubefilter and Net Influencer: US Shorts revenue per watch hour above
//   in-stream.
// - Alphabet Q2 2023 results (Jul 25, 2023), as reported by TechCrunch: 2B+
//   logged-in monthly Shorts users (the latest monthly figure Google has given).
// - Mark Zuckerberg on Instagram (Sep 24, 2025), as reported by Reuters / Arab
//   News: 3B Instagram monthly active users.
// Re-check when a source republishes; bump STATS_CHECKED and the post's updatedAt.

export const STATS_CHECKED = "2026-10-29";

export type StatSource = { label: string; href: string };

export type Stat = {
  id: string;
  /** The number as shown big ("200B"). */
  figure: string;
  /** One standalone sentence that can be quoted on its own. */
  claim: string;
  /** When the figure was true, as a reader would say it ("Jan 2026"). */
  asOf: string;
  source: StatSource;
  /** Marks creator-reported or third-party estimates. */
  estimate?: boolean;
};

export type StatGroup = { id: string; title: string; stats: Stat[] };

const YT_CEO_2026: StatSource = {
  label: "YouTube Blog: From the CEO, what's coming to YouTube in 2026 (Jan 21, 2026)",
  href: "https://blog.youtube/inside-youtube/the-future-of-youtube-2026/",
};
const PEW_2025: StatSource = {
  label: "Pew Research Center: Americans' Social Media Use 2025 (Nov 20, 2025)",
  href: "https://www.pewresearch.org/internet/2025/11/20/americans-social-media-use-2025/",
};
const META_Q4_2025: StatSource = {
  label: "Meta Q4 2025 earnings call, prepared remarks (Jan 28, 2026)",
  href: "https://www.marketscreener.com/news/meta-platforms-q4-2025-earnings-call-prepared-remarks-ce7e5bdedb8dff2c",
};
const ALPHABET_Q3_2025: StatSource = {
  label: "Tubefilter: Shorts now make more money for YouTube than long-form, quoting Alphabet's Q3 2025 call (Oct 29, 2025)",
  href: "https://www.tubefilter.com/2025/10/29/shorts-now-make-more-money-for-youtube-than-long-form/",
};

const bench = (id: string): (typeof BENCHMARKS)[number] => {
  const b = BENCHMARKS.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown benchmark: ${id}`);
  return b;
};
const benchSource = (id: string): StatSource => {
  const study = ENGAGEMENT_STUDIES[bench(id).study];
  return { label: `${study.name}: ${study.title} (${study.published})`, href: study.url };
};
const pct = (v: number): string => `${v}%`;

const usRpm = COUNTRY_RPM.find((c) => c.country === "United States")!;
const usTikTok = MARKET_RPM.find((c) => c.country === "United States")!;
const ttViews = bench("tt-views-si");
const igViews = bench("ig-views-dash");
const ytViews = bench("yt-views-cdb");

export const STAT_GROUPS: StatGroup[] = [
  {
    id: "audience",
    title: "Audience",
    stats: [
      {
        id: "shorts-daily-views",
        figure: "200B",
        claim: "YouTube Shorts average 200 billion views a day.",
        asOf: "Jan 2026",
        source: YT_CEO_2026,
      },
      {
        id: "shorts-monthly-users",
        figure: "2B+",
        claim: "More than 2 billion logged-in users watch YouTube Shorts every month, the latest monthly figure Google has published.",
        asOf: "Jul 2023",
        source: {
          label: "TechCrunch: Google says 2 billion logged-in monthly users are watching YouTube Shorts (Jul 25, 2023)",
          href: "https://techcrunch.com/2023/07/25/google-says-2-billion-logged-in-monthly-users-are-watching-youtube-shorts/",
        },
      },
      {
        id: "instagram-mau",
        figure: "3B",
        claim: "Instagram has 3 billion monthly active users, its first published user count since 2022.",
        asOf: "Sep 2025",
        source: {
          label: "Reuters via Arab News: Zuckerberg says Instagram has grown to 3 billion monthly active users (Sep 24, 2025)",
          href: "https://www.arabnews.com/node/2616582",
        },
      },
      { id: "us-youtube", figure: "84%", claim: "84% of US adults use YouTube, more than any other platform.", asOf: "2025", source: PEW_2025 },
      { id: "us-instagram", figure: "50%", claim: "Half of US adults use Instagram.", asOf: "2025", source: PEW_2025 },
      { id: "us-tiktok", figure: "37%", claim: "37% of US adults use TikTok, up from 21% in 2021.", asOf: "2025", source: PEW_2025 },
    ],
  },
  {
    id: "habit",
    title: "Daily habit",
    stats: [
      { id: "tiktok-daily", figure: "24%", claim: "About a quarter of US adults (24%) use TikTok every day.", asOf: "2025", source: PEW_2025 },
      {
        id: "tiktok-daily-young",
        figure: "~50%",
        claim: "Roughly half of US adults aged 18 to 29 go on TikTok at least once a day.",
        asOf: "2025",
        source: PEW_2025,
      },
      { id: "instagram-young", figure: "80%", claim: "Eight in ten US adults aged 18 to 29 use Instagram.", asOf: "2025", source: PEW_2025 },
      { id: "youtube-several", figure: "33%", claim: "33% of US adults visit YouTube several times a day.", asOf: "2025", source: PEW_2025 },
    ],
  },
  {
    id: "growth",
    title: "Growth",
    stats: [
      {
        id: "reels-watch-time",
        figure: "+30%",
        claim: "Instagram Reels watch time in the US grew more than 30% year over year in the fourth quarter of 2025.",
        asOf: "Q4 2025",
        source: META_Q4_2025,
      },
      {
        id: "edits-share",
        figure: "~10%",
        claim: "Nearly 10% of the Reels people watch each day are made in Meta's Edits app, almost triple the quarter before.",
        asOf: "Q4 2025",
        source: META_Q4_2025,
      },
      {
        id: "ai-tools",
        figure: "1M+",
        claim: "More than 1 million YouTube channels used YouTube's AI creation tools each day in December 2025.",
        asOf: "Dec 2025",
        source: YT_CEO_2026,
      },
      {
        id: "autodub",
        figure: "6M+",
        claim: "YouTube averaged more than 6 million daily viewers who watched at least 10 minutes of auto-dubbed videos.",
        asOf: "Dec 2025",
        source: YT_CEO_2026,
      },
    ],
  },
  {
    id: "money",
    title: "Money",
    stats: [
      {
        id: "shorts-rpwh",
        figure: "US",
        claim: "In the US, YouTube Shorts now earn more revenue per watch hour than traditional in-stream videos, according to Alphabet's CEO.",
        asOf: "Oct 2025",
        source: ALPHABET_Q3_2025,
      },
      {
        id: "youtube-payout",
        figure: "$100B+",
        claim: "YouTube paid more than $100 billion to creators, artists and media companies in the four years before 2026.",
        asOf: "Jan 2026",
        source: YT_CEO_2026,
      },
      {
        id: "shorts-creator-share",
        figure: `${POOL_EXAMPLE.creatorCut * 100}%`,
        claim: `YouTube creators keep ${POOL_EXAMPLE.creatorCut * 100}% of the Shorts ad revenue allocated to their views, against 55% on long videos.`,
        asOf: "2026",
        source: SHORTS_PAY_SOURCES.monetization,
      },
      {
        id: "shorts-us-rpm",
        figure: `$${usRpm.low.toFixed(2)}–$${usRpm.high.toFixed(2)}`,
        claim: `YouTube Shorts pay about $${usRpm.low.toFixed(2)} to $${usRpm.high.toFixed(2)} per 1,000 views in the US, based on creator reports.`,
        asOf: "Jun 2026",
        source: SHORTS_PAY_SOURCES.countryRpm,
        estimate: true,
      },
      {
        id: "tiktok-us-rpm",
        figure: `~$${usTikTok.rpm.toFixed(2)}`,
        claim: `TikTok's Creator Rewards Program pays a typical $${usTikTok.rpm.toFixed(2)} per 1,000 qualified views in the US, based on creator reports.`,
        asOf: "Sep 2026",
        source: TIKTOK_PAY_SOURCES.marketRpm,
        estimate: true,
      },
      {
        id: "tiktok-min-length",
        figure: `${TIKTOK_RULES.minSeconds / 60} min`,
        claim: "TikTok's Creator Rewards Program only pays for videos over one minute long.",
        asOf: "Jul 2026",
        source: TIKTOK_PAY_SOURCES.terms,
      },
    ],
  },
  {
    id: "engagement",
    title: "Engagement",
    stats: [
      {
        id: "tiktok-er",
        figure: pct(ttViews.value),
        claim: `The average TikTok from a brand account got a ${pct(ttViews.value)} engagement rate by views in 2025, and 3.85% in the first half of 2026.`,
        asOf: ttViews.period,
        source: benchSource("tt-views-si"),
      },
      {
        id: "reels-er",
        figure: pct(igViews.value),
        claim: `Instagram Reels averaged a ${pct(igViews.value)} engagement rate by views in the second half of 2025.`,
        asOf: igViews.period,
        source: benchSource("ig-views-dash"),
      },
      {
        id: "shorts-er",
        figure: pct(ytViews.value),
        claim: `The median YouTube channel got a ${pct(ytViews.value)} engagement rate on Shorts (likes and comments by views), against 3.67% on long videos.`,
        asOf: "Aug 2026",
        source: benchSource("yt-views-cdb"),
      },
    ],
  },
  {
    id: "length",
    title: "Length",
    stats: [
      {
        id: "shorts-3min",
        figure: "3 min",
        claim: "YouTube Shorts can be up to three minutes long, up from one minute before October 15, 2024.",
        asOf: "Oct 2024",
        source: { label: "YouTube Help: Upload YouTube Shorts up to 3 minutes", href: "https://support.google.com/youtube/answer/15424877" },
      },
      {
        id: "reels-3min",
        figure: "3 min",
        claim: "Instagram Reels can be up to three minutes long, up from 90 seconds before January 2025.",
        asOf: "Jan 2025",
        source: {
          label: "Engadget: Instagram swoops in with 3-minute Reels (Jan 18, 2025)",
          href: "https://www.engadget.com/social-media/instagram-swoops-in-with-3-minute-reels-and-rectangular-profile-grids-as-the-tiktok-ban-gets-real-201316339.html",
        },
      },
      {
        id: "tiktok-10min",
        figure: "10 min",
        claim: "Most TikTok accounts can upload videos up to 10 minutes long, the limit since 2022.",
        asOf: "2022",
        source: {
          label: "NBC News: TikTok will now let users post videos 10 minutes long (Feb 28, 2022)",
          href: "https://www.nbcnews.com/pop-culture/pop-culture-news/tiktok-will-now-let-users-post-videos-10-minutes-long-rcna17965",
        },
      },
    ],
  },
];

export const ALL_STATS: Stat[] = STAT_GROUPS.flatMap((g) => g.stats);

export function statGroup(id: string): StatGroup {
  const g = STAT_GROUPS.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown stat group: ${id}`);
  return g;
}

export function getStat(id: string): Stat {
  const s = ALL_STATS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown stat: ${id}`);
  return s;
}

/** Every distinct source, in first-use order, for the Sources list and the Dataset JSON-LD. */
export const STAT_SOURCES: StatSource[] = ALL_STATS.reduce<StatSource[]>((list, s) => {
  if (!list.some((x) => x.href === s.source.href)) list.push(s.source);
  return list;
}, []);

/* ── Charts (each bar is a published figure from one source) ─────────── */

export type StatChart = { id: string; title: string; unit: "%"; rows: { label: string; value: number }[]; caption: string; source: StatSource };

export const STAT_CHARTS: Record<"usUsage" | "engagement", StatChart> = {
  usUsage: {
    id: "us-usage",
    title: "Share of US adults who use each app",
    unit: "%",
    rows: [
      { label: "YouTube", value: 84 },
      { label: "Facebook", value: 71 },
      { label: "Instagram", value: 50 },
      { label: "TikTok", value: 37 },
    ],
    caption: "Pew Research Center survey of 5,022 US adults, February 5 to June 18, 2025.",
    source: PEW_2025,
  },
  engagement: {
    id: "engagement",
    title: "Engagement rate by views",
    unit: "%",
    rows: [
      { label: "TikTok", value: ttViews.value },
      { label: "Instagram Reels", value: igViews.value },
      { label: "YouTube Shorts", value: ytViews.value },
    ],
    caption: `TikTok: ${ENGAGEMENT_STUDIES[ttViews.study].name}, ${ttViews.period}. Reels: ${ENGAGEMENT_STUDIES[igViews.study].name}, ${igViews.period}. Shorts: ${ENGAGEMENT_STUDIES[ytViews.study].name} median, to August 2026. Each study counted slightly different interactions.`,
    source: benchSource("tt-views-si"),
  },
};

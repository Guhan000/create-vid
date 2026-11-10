import { AI_CLIP_PAGE, AI_FILM_PAGE, AVATAR_PAGE, FACELESS_PAGE, GAMEPLAY_PAGE, TALKING_CHARACTER_PAGE } from "@/app/components/seo/mode-pages";
import { PUBLIC_BILLING_PLANS } from "@/lib/billing/credits";
import { LIVE_AUDIENCES, audiencePath } from "@/lib/content/audiences";
import { postPath, sortedPosts, type BlogCategory, type BlogPost } from "@/lib/content/blog";
import { LIVE_ALTERNATIVES_PAGES, LIVE_VS_PAGES, alternativesPath, vsPath } from "@/lib/content/compare";
import { COMPETITORS_CHECKED, CREATVID } from "@/lib/content/competitors";
import { LIVE_NICHES, nichePath } from "@/lib/content/niches";
import { STATS_BY_POST } from "@/lib/content/stats";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { AI_FILM_COST, COST_30, COST_60, n } from "@/lib/content/video-costs";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";

// /llms.txt and /llms-full.txt (https://llmstxt.org): a plain-text map of the
// site for AI assistants and answer engines. Both are built from the same
// registries as the sitemap and the footer, so a page appears here the day
// it goes live, drafts never do, and every product fact comes from the code
// (plans and credit costs from lib/billing, posting platforms and languages
// from lib/content/competitors.ts). Never hand-edit the output.

const MODE_PAGES = [FACELESS_PAGE, AVATAR_PAGE, TALKING_CHARACTER_PAGE, GAMEPLAY_PAGE, AI_FILM_PAGE, AI_CLIP_PAGE];

/**
 * One-line summary. Built here rather than reusing SITE_DESCRIPTION so the
 * posting platforms always match CREATVID.publishTo, the source of truth.
 */
const SUMMARY = `${SITE_NAME} creates faceless, UGC, 3D character, gameplay, AI Film and AI Clip short videos with AI: script, voiceover, visuals and captions in one studio, ready for YouTube Shorts, TikTok and Reels, with scheduled posting to ${CREATVID.publishTo.join(" and ")}.`;

/** Plan names as the pricing card shows them (lib/billing names the agency tier "Ultra Meter 1"). */
const planName = (p: (typeof PUBLIC_BILLING_PLANS)[number]): string => (p.id === "ultra_meter_1" ? "Ultra Meter" : p.name);

const url = (path: string): string => `${SITE_URL}${path}`;
const link = (title: string, path: string, note: string): string => `- [${title}](${url(path)}): ${note}`;
/** Titles without the " | CreatVid" suffix. */
const bare = (title: string): string => title.replace(/\s*\|\s*CreatVid$/, "");
const usd = (v: number): string => `$${n(v)}`;

/** Bullet list of product facts, every value read from the product code. */
function productFacts(): string[] {
  const plans = PUBLIC_BILLING_PLANS.map((p) => `${planName(p)} ${usd(p.monthlyPrice)}/month (${usd(p.annualMonthlyPrice)}/month billed yearly), ${n(p.credits)} credits a month`);
  return [
    "- What it is: a web app that turns a topic or script into a finished short video: script, AI voiceover, visuals, word-by-word captions and music.",
    "- Formats: faceless (stock footage, moving AI images or Animated AI Scenes), UGC (a lip-synced AI presenter), 3D character (a talking animal, object or mascot), gameplay (a narrated story over Minecraft or Subway Surfers footage), AI Film (a multi-shot short film whose characters speak their own lines, with sound from the video model, no narrator) and AI Clip (one clip with sound from Seedance 2.0, Kling 4.0, Wan 3, Grok Imagine or P-Video 2).",
    `- Output: ${CREATVID.lengths}; ${CREATVID.aspects}; 1080p; no watermark; commercial use on paid plans.`,
    `- Voiceover languages: ${CREATVID.voiceLanguages}.`,
    `- Auto-posting: scheduled publishing to ${CREATVID.publishTo.join(" and ")}. Other apps: download the MP4.`,
    "- YouTube uploads made by CreatVid set YouTube's altered or synthetic content disclosure automatically.",
    `- Plans: ${plans.join("; ")}. Yearly plans add all 12 months of credits at once. No free plan.`,
    `- Credits per 60-second 9:16 video with voice, music and captions: faceless stock ${n(COST_60.stock)}, faceless Animated AI Scenes ${n(COST_60.fullAiHigh)}–${n(COST_60.fullAiUltra)}, gameplay ${n(COST_60.gameplay)}, UGC ${n(COST_60.avatarHigh)}–${n(COST_60.avatarUltra)}, 3D character ${n(COST_60.characterHigh)}–${n(COST_60.characterUltra)}, AI Film ${n(AI_FILM_COST.high60)}–${n(AI_FILM_COST.ultra60)} (captions on). AI Clip is priced by model, resolution and length. A 30-second faceless stock video is ${n(COST_30.stock)} credits.`,
    "- Support: support@creatvid.com",
  ];
}

const CATEGORY_HEADINGS: Record<BlogCategory, string> = {
  "How-to": "Guides",
  Ideas: "Ideas and examples",
  Money: "Creator money",
  Stats: "Statistics",
  Comparisons: "Tool comparisons (blog)",
};

function postsBy(category: BlogCategory): BlogPost[] {
  return sortedPosts().filter((p) => p.category === category);
}

/** The short map: one line per page, grouped by section. */
export function buildLlmsTxt(): string {
  const out: string[] = [
    `# ${SITE_NAME}`,
    "",
    `> ${SUMMARY}`,
    "",
    "Key facts:",
    ...productFacts(),
    "",
    `A longer version with every page's description, key facts and FAQs is at ${url("/llms-full.txt")}.`,
    "",
    "## Video generators",
    ...MODE_PAGES.map((m) => link(m.breadcrumb, m.path, m.meta.description)),
  ];
  if (LIVE_AUDIENCES.length) {
    out.push("", "## Platforms", ...LIVE_AUDIENCES.map((a) => link(a.hero.title, audiencePath(a.slug), a.meta.description)));
  }
  out.push("", "## Niche video generators", ...LIVE_NICHES.map((v) => link(v.hero.title, nichePath(v.slug), v.meta.description)));
  out.push("", "## Free tools (no sign-up)", ...LIVE_TOOLS.map((t) => link(t.name, toolPath(t.slug), t.summary)));
  for (const category of ["Stats", "How-to", "Ideas", "Money", "Comparisons"] as BlogCategory[]) {
    const posts = postsBy(category);
    if (posts.length) out.push("", `## ${CATEGORY_HEADINGS[category]}`, ...posts.map((p) => link(p.title, postPath(p.slug), p.description)));
  }
  const compare = [
    ...LIVE_VS_PAGES.map((p) => link(p.hero.title, vsPath(p.slug), p.meta.description)),
    ...LIVE_ALTERNATIVES_PAGES.map((p) => link(bare(p.meta.title), alternativesPath(p.slug), p.meta.description)),
  ];
  if (compare.length) out.push("", "## Comparisons", ...compare);
  out.push(
    "",
    "## Optional",
    link("All video generators", "/videos", "Every format, platform and niche page."),
    link("All free tools", "/tools", "Calculators, generators and checkers for Shorts, TikTok and Reels creators."),
    link("Blog", "/blog", "Every guide, ideas list and statistics page."),
    link("Privacy policy", "/privacy", "How CreatVid handles personal data."),
    link("Terms of service", "/terms", "Terms for using CreatVid."),
  );
  return `${out.join("\n")}\n`;
}

/* ── Full version ─────────────────────────────────────────────────────── */

function faqBlock(faqs: { q: string; a: string }[]): string[] {
  return faqs.length ? ["", "FAQ:", ...faqs.flatMap((f) => [`Q: ${f.q}`, `A: ${f.a}`])] : [];
}

function pageBlock(title: string, path: string, description: string, opts: { updated?: string; facts?: string[]; faqs?: { q: string; a: string }[] } = {}): string[] {
  return [
    "",
    `### ${title}`,
    `URL: ${url(path)}`,
    ...(opts.updated ? [`Updated: ${opts.updated}`] : []),
    "",
    description,
    ...(opts.facts?.length ? ["", "Key facts:", ...opts.facts.map((f) => `- ${f}`)] : []),
    ...faqBlock(opts.faqs ?? []),
  ];
}

/** The long version: every live page with its description, key facts and FAQs. */
export function buildLlmsFullTxt(): string {
  const out: string[] = [
    `# ${SITE_NAME}`,
    "",
    `> ${SUMMARY}`,
    "",
    `This file lists every public page on ${SITE_URL} with its summary, key facts and frequently asked questions. The short version is ${url("/llms.txt")}.`,
    "",
    "## About CreatVid",
    "",
    ...productFacts(),
    "",
    "## Video generators",
  ];
  for (const m of MODE_PAGES) out.push(...pageBlock(bare(m.meta.title), m.path, m.meta.description, { updated: m.updatedAt, facts: m.takeaways, faqs: m.faqs }));

  if (LIVE_AUDIENCES.length) {
    out.push("", "## Platforms");
    for (const a of LIVE_AUDIENCES) {
      out.push(...pageBlock(a.hero.title, audiencePath(a.slug), a.meta.description, { updated: a.updatedAt, facts: a.takeaways, faqs: a.faqs }));
    }
  }

  out.push("", "## Niche video generators");
  for (const v of LIVE_NICHES) out.push(...pageBlock(v.hero.title, nichePath(v.slug), v.meta.description, { updated: v.updatedAt, faqs: v.faqs }));

  out.push("", "## Free tools (no sign-up)");
  for (const t of LIVE_TOOLS) out.push(...pageBlock(t.name, toolPath(t.slug), t.summary, { updated: t.updatedAt }));

  for (const category of ["Stats", "How-to", "Ideas", "Money", "Comparisons"] as BlogCategory[]) {
    const posts = postsBy(category);
    if (!posts.length) continue;
    out.push("", `## ${CATEGORY_HEADINGS[category]}`);
    for (const p of posts) {
      const data = STATS_BY_POST[p.slug];
      // Stats posts list every figure with its source, so a quote can name the original publisher.
      const facts = data ? data.stats.map((s) => `${s.claim} (${s.source.label}${s.estimate ? "; estimate" : ""})`) : undefined;
      out.push(...pageBlock(p.title, postPath(p.slug), `${p.description} ${p.dek}`, { updated: p.updatedAt, facts, faqs: p.faqs }));
    }
  }

  if (LIVE_VS_PAGES.length || LIVE_ALTERNATIVES_PAGES.length) {
    out.push("", "## Comparisons", "", "Competitor facts were checked on each tool's own site on the date given with each page.");
    for (const p of LIVE_VS_PAGES) {
      const rows = p.rows.map((r) => `${r.label}: CreatVid: ${r.creatvid}. ${p.competitor}: ${r.them}.`);
      const checked = `Checked ${p.checkedAt ?? COMPETITORS_CHECKED}.`;
      out.push(...pageBlock(p.hero.title, vsPath(p.slug), `${p.verdict.creatvid} ${p.verdict.them} ${checked}`, { updated: p.updatedAt, facts: [...p.takeaways, ...rows], faqs: p.faqs }));
    }
    for (const p of LIVE_ALTERNATIVES_PAGES) {
      const checked = `Checked ${p.checkedAt ?? COMPETITORS_CHECKED}.`;
      out.push(...pageBlock(bare(p.meta.title), alternativesPath(p.slug), `${p.hero.lead} ${checked}`, { updated: p.updatedAt, facts: p.takeaways, faqs: p.faqs }));
    }
  }

  return `${out.join("\n")}\n`;
}

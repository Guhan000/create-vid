import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { HashtagGenerator } from "../../components/tools/hashtags/HashtagGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import {
  HASHTAG_TIERS,
  INSTAGRAM_HASHTAG_CAP,
  REACH_TAGS,
  YOUTUBE_HASHTAGS_SHOWN,
  YOUTUBE_HASHTAG_IGNORE_OVER,
} from "@/lib/content/hashtags";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("hashtag-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Hashtag Generator for TikTok, Shorts & Reels (Free)";
const DESCRIPTION =
  "Get hashtags that describe your video, sized to each platform's 2026 rules: 3 that show by a Shorts title, 5 for Reels, 3 to 5 for TikTok. Free, no sign-up.";
const TITLE_TOOL = toolPath("youtube-shorts-title-generator");
const IDEAS_TOOL = toolPath("video-ideas-generator");
const ALGORITHM = postPath("youtube-shorts-algorithm");
const SHORTS_IDEAS = postPath("youtube-shorts-ideas");
const CAPTION_TOOL = toolPath("caption-generator");
const DESCRIPTION_TOOL = toolPath("youtube-description-generator");
const BIO_TOOL = toolPath("bio-generator");
const TIKTOK_ALGORITHM = postPath("tiktok-algorithm");
const OG_IMAGE = contentOgImage("tool-hashtag-generator.jpg", "Hashtag generator for TikTok, YouTube Shorts and Instagram Reels - CreatVid");

const PLATFORM_ROWS = [
  {
    name: "YouTube Shorts",
    limit: `More than ${YOUTUBE_HASHTAG_IGNORE_OVER} and YouTube ignores every hashtag on the video.`,
    shown: `Up to ${YOUTUBE_HASHTAGS_SHOWN}, by the title. YouTube picks the ones it finds most engaging.`,
    tool: "5 tags. Put the first 3 in the title or at the top of the description.",
    source: "YouTube Help, \"Use hashtags for YouTube videos\"",
  },
  {
    name: "Instagram Reels",
    limit: `${INSTAGRAM_HASHTAG_CAP} per reel or post, caption and first comment together.`,
    shown: "In the caption. Instagram has asked creators to skip generic tags like #reels and #explore.",
    tool: "5 tags, one of them Instagram's own community tag when there is one.",
    source: "Instagram's @creators account, December 2025",
  },
  {
    name: "TikTok",
    limit: "No published hashtag count. Tags count toward the caption length.",
    shown: "In the caption, each one tappable.",
    tool: "5 tags, with a TikTok community tag like #BookTok when one fits.",
    source: "TikTok publishes no number; 3 to 5 is our recommendation",
  },
];

const HOW = [
  { title: "Describe the video, not the channel", body: "\"Repotting a monstera without killing it\" gets you tags for that video. \"Plants\" gets you tags for every plant video ever made." },
  { title: "Pick your platform", body: "Each tab hands you a set sized to that app's rules, most specific first." },
  { title: "Check one tag in the app", body: "Tap a tag before you post. If it's full of unrelated videos, swap it for one from the tier lists below the set." },
];

const RULES = [
  { title: "Describe, don't decorate", body: "A hashtag is a label. It tells the platform and searchers what the video is. YouTube says unrelated tags can get a video removed, so a tag that's only there for reach is a risk, not a bonus." },
  { title: "Specific first", body: "The first tags carry the most weight: they're the ones YouTube can show by your title and the ones people read first. Lead with what this video is about." },
  { title: "Fewer, better", body: "Five tags that fit beat thirty that almost fit. Instagram now allows five; YouTube ignores all of them past sixty; nobody reads a wall of tags under a TikTok." },
  { title: "Capital letters for every word", body: "#MealPrepSunday reads faster than #mealprepsunday, and screen readers say it as three words instead of one long one. The capitals don't change which hashtag it is." },
];

const FAQS = [
  {
    q: "How many hashtags should I use on YouTube Shorts?",
    a: `Three to five. YouTube shows up to ${YOUTUBE_HASHTAGS_SHOWN} hashtags by the title, and if a video has more than ${YOUTUBE_HASHTAG_IGNORE_OVER} it ignores all of them. The generator gives you five and highlights the three to put first, in the title or at the top of the description.`,
  },
  {
    q: "How many hashtags can you use on Instagram Reels now?",
    a: `${INSTAGRAM_HASHTAG_CAP}. Instagram started limiting posts and reels to five hashtags in December 2025, and hashtags in the first comment count toward the same five. That's why the Instagram set here is exactly five tags.`,
  },
  {
    q: "How many hashtags should I use on TikTok?",
    a: "TikTok doesn't publish a number. Hashtags count toward your caption length, and a caption that's mostly tags tells viewers nothing. We recommend three to five that describe the video, which is what the TikTok set gives you.",
  },
  {
    q: "Are these trending hashtags?",
    a: "No, and we'd rather say so. The generator picks tags that describe your video and that people already use, but it doesn't see live trend data. A trending tag that has nothing to do with your video won't help it, and on YouTube an unrelated tag can get it hidden. Tap a tag in the app to see how active it is before you post.",
  },
  {
    q: "Should I add #shorts or #fyp?",
    a: `Neither is needed. YouTube treats a vertical or square video up to three minutes long as a Short with or without #shorts, and #fyp says nothing about your video. The generator leaves out reach tags like ${REACH_TAGS.slice(0, 4).join(", ")} on purpose.`,
  },
  {
    q: "Is what I type saved?",
    a: "Your description is sent to our server to pick the tags and isn't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["hashtag generator", "tiktok hashtag generator", "youtube shorts hashtag generator", "instagram reels hashtag generator", "youtube hashtag generator"],
  alternates: { canonical: PATH },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: PATH,
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Tools", path: "/tools" },
  { name: TOOL.name, path: PATH },
];

function jsonLd(): string {
  return serialize([
    {
      "@type": "SoftwareApplication",
      name: `${TOOL.name} by ${SITE_NAME}`,
      url: `${SITE_URL}${PATH}`,
      description: DESCRIPTION,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

export default function HashtagGeneratorPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[20ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            <span className="text-cv-accent">Hashtag</span> generator for TikTok, Shorts and Reels
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Describe your video and get hashtags that say what it is, from specific to broad, in a set sized to each platform&apos;s current rules. Copy the set for YouTube Shorts, TikTok or Instagram Reels in one tap.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Sized to 2026 platform limits", "No #fyp filler", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Hashtag generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <HashtagGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>Thirty seconds, and the tags describe the video you actually made.</p>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {HOW.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.06}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{s.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{s.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Platform rules */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="limits-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="limits-heading" className={H2}>
              How many hashtags each platform allows in 2026
            </h2>
            <p className={LEAD}>
              The three apps now treat hashtags very differently. Here&apos;s what each one says, where it says it, and the set the generator builds to fit.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border lg:grid-cols-3">
            {PLATFORM_ROWS.map((p) => (
              <div key={p.name} className="flex flex-col gap-4 bg-cv-bg-deep p-6 sm:p-7">
                <p className="text-title font-semibold text-cv-text-primary">{p.name}</p>
                <dl className="flex flex-col gap-3 text-body">
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Limit</dt>
                    <dd className="mt-1 text-cv-text-secondary">{p.limit}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Where they show</dt>
                    <dd className="mt-1 text-cv-text-secondary">{p.shown}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">What you get here</dt>
                    <dd className="mt-1 text-cv-text-primary">{p.tool}</dd>
                  </div>
                </dl>
                <p className="mt-auto border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">Source: {p.source}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tiers */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="tiers-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="tiers-heading" className={H2}>
              Specific, community, broad: why the order matters
            </h2>
            <p className={LEAD}>
              Every run returns three tiers. Each platform set takes two specific tags, two community tags and one broad one, in that order, because the first tags are the ones that get shown and read.
            </p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
            {HASHTAG_TIERS.map((t, i) => (
              <li key={t.id} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{t.name}</p>
                <p className="text-body text-cv-text-secondary">{t.job}</p>
                <p className="mt-2 text-caption text-cv-text-tertiary">{t.rule}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-lg border border-cv-border bg-cv-bg-deep p-6">
            <p className="text-title font-semibold text-cv-text-primary">Tags you won&apos;t get from this generator</p>
            <p className="mt-2 max-w-[680px] text-body text-cv-text-secondary">
              Reach tags describe nothing about your video, so they can&apos;t help anyone find it. Instagram has asked creators to stop using two of them by name.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {REACH_TAGS.map((t) => (
                <li key={t} className="rounded-full border border-cv-border px-3 py-1 font-mono text-caption text-cv-text-tertiary line-through decoration-cv-border-strong">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Rules */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="rules-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="rules-heading" className={H2}>
              Do hashtags still work?
            </h2>
            <p className={LEAD}>
              As labels, yes. As a reach trick, no. Watch time and whether viewers stay decide how far a video goes; hashtags help the right viewers and searchers find it in the first place.
            </p>
            <Link href={ALGORITHM} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              What does decide reach: the Shorts algorithm
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={TIKTOK_ALGORITHM} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              And on TikTok: how For You ranks videos
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {RULES.map((r, i) => (
              <Reveal key={r.title} delay={i * 0.05}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{r.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{r.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Limits, trends and what the generator leaves out." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Tags help people find a video. Make one worth finding."
            lead="Paste your topic. CreatVid writes the script, records the voice, builds a visual for every line and times the captions to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              More free tools:{" "}
              <Link href={IDEAS_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Video ideas generator
              </Link>
              {" · "}
              <Link href={SHORTS_IDEAS} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                50 YouTube Shorts ideas
              </Link>
              {" · "}
              <Link href={TITLE_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Title generator
              </Link>
              {" · "}
              <Link href={CAPTION_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Caption generator
              </Link>
              {" · "}
              <Link href={DESCRIPTION_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                YouTube description generator
              </Link>
              {" · "}
              <Link href={BIO_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Bio generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

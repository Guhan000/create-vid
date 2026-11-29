import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { EngagementRateCalculator, type CalculatorParams } from "../../components/tools/engagement-rate/EngagementRateCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import {
  BASES,
  BENCHMARKS,
  ENGAGEMENT_PLATFORMS,
  ENGAGEMENT_PLATFORM_BY_ID,
  ENGAGEMENT_STUDIES,
  EXAMPLE,
  RATES_CHECKED,
  countsLabel,
  engagementRate,
  formatPublished,
  formatRate,
  sumCounts,
  type StudyId,
} from "@/lib/content/engagement-rates";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("engagement-rate-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Engagement Rate Calculator: TikTok, Reels, Shorts";
const DESCRIPTION =
  "Work out a video's engagement rate by views, reach or followers, then compare it like for like with 2026 TikTok, Reels and Shorts studies. Free.";
const GUIDE = postPath("good-engagement-rate");
const BEST_TIME = postPath("best-time-to-post");
const OG_IMAGE = contentOgImage("tool-engagement-rate-calculator.jpg", "Engagement rate calculator for TikTok, Reels and Shorts - CreatVid");
const CHECKED = new Date(`${RATES_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const C = EXAMPLE.counts;
const TOTAL = sumCounts(C);
const LIKES_COMMENTS = C.likes + C.comments;
const n = (x: number): string => x.toLocaleString("en-US");
const DENOMINATORS = { views: EXAMPLE.views, reach: EXAMPLE.reach, followers: EXAMPLE.followers } as const;

const FAQS = [
  {
    q: "How do you calculate engagement rate?",
    a: `Add up a video's likes, comments, shares and saves, divide by its views, and multiply by 100. A video with ${n(C.likes)} likes, ${C.comments} comments, ${C.shares} shares and ${C.saves} saves has ${n(TOTAL)} interactions; on ${n(EXAMPLE.views)} views that's ${formatRate(engagementRate(TOTAL, EXAMPLE.views))}. Swap views for reach or followers and you get the other two rates people quote.`,
  },
  {
    q: "Should I calculate engagement rate by views or by followers?",
    a: "By views when you're judging a video, because on TikTok, Reels and Shorts many of the people who see it don't follow you. By followers when you're talking to a brand, because that's what they can work out from your public profile. By reach on Instagram, where Insights reports it and Adam Mosseri has told creators to read likes and sends per reach.",
  },
  {
    q: "Why is my engagement rate by followers so high?",
    a: `Because the video reached far more people than follow you. Our example has ${n(EXAMPLE.views)} views on an account with ${n(EXAMPLE.followers)} followers, so the same ${n(TOTAL)} interactions are ${formatRate(engagementRate(TOTAL, EXAMPLE.views))} by views and ${formatRate(engagementRate(TOTAL, EXAMPLE.followers))} by followers. On a video that goes viral the follower-based rate can pass 100%. It's not wrong, it just stops describing the video.`,
  },
  {
    q: "Why does the calculator give me a different rate for each study?",
    a: `Because the studies didn't count the same things. Socialinsider's TikTok figure adds saves; Dash Social's leaves them out; CreatorDB's YouTube figure only counts likes and comments. The calculator recounts your numbers each study's way before comparing, so your shares and saves aren't held against a figure that never counted them.`,
  },
  {
    q: "Should I use views or engaged views for YouTube Shorts?",
    a: "The public view count. Since March 31, 2025, YouTube counts a Shorts view every time one starts to play or replay, and keeps the older, stricter number as engaged views in Advanced mode. CreatorDB's 2.59% benchmark was worked out from public counts. Engaged views are fewer, so they'd give you a higher rate than the study's.",
  },
  {
    q: "Are my numbers saved or sent anywhere?",
    a: "No. Everything is calculated in your browser. Your numbers sit in the page address so you can bookmark them or send them to someone, and that's all.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "engagement rate calculator",
    "tiktok engagement rate calculator",
    "instagram engagement rate calculator",
    "reels engagement rate calculator",
    "youtube shorts engagement rate calculator",
    "how to calculate engagement rate",
    "engagement rate formula",
  ],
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
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

export default async function EngagementRateCalculatorPage({ searchParams }: { searchParams: Promise<CalculatorParams> }): Promise<React.ReactElement> {
  const studyIds = [...new Set(BENCHMARKS.map((b) => b.study))] as StudyId[];
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-rise relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[20ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            <span className="text-cv-accent">Engagement rate</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Put in one video&apos;s views, likes, comments, shares and saves. You get its engagement rate by views, reach and followers, and each one is checked against 2026 studies that counted
            the same interactions you did, so the comparison is fair.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Benchmarks checked ${CHECKED}`, "TikTok, Instagram Reels and YouTube Shorts", "Free, runs in your browser"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Calculator">
        <div className="cv-animate-rise mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <EngagementRateCalculator params={await searchParams} />
        </div>
      </section>

      {/* The formula, three denominators, one worked example. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="formula-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="formula-heading" className={H2}>
              The engagement rate formula, three ways
            </h2>
            <p className={LEAD}>
              The top of the fraction is always the same: the interactions on the video. What you divide by changes the answer more than anything the video did. Here&apos;s one TikTok with{" "}
              {n(C.likes)} likes, {C.comments} comments, {C.shares} shares and {C.saves} saves, {n(TOTAL)} interactions in all.
            </p>
          </Reveal>
          <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {BASES.map((b, i) => (
              <Reveal as="li" key={b.id} delay={i * 0.06} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[2rem_minmax(0,1fr)_7rem] sm:gap-6">
                <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <p className="text-title font-semibold text-cv-text-primary">{b.label}</p>
                  <p className="mt-1 font-mono text-caption text-cv-text-secondary">{b.formula}</p>
                  <p className="mt-2 text-body-lg text-cv-text-secondary">{b.use}</p>
                </div>
                <p className="col-start-2 font-mono text-body tabular-nums text-cv-text-primary sm:col-start-3 sm:text-right">
                  <span className="block text-caption text-cv-text-tertiary">
                    {n(TOTAL)} ÷ {n(DENOMINATORS[b.id])}
                  </span>
                  <span className="text-title font-semibold text-cv-accent">{formatRate(engagementRate(TOTAL, DENOMINATORS[b.id]))}</span>
                </p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="benchmarks-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="benchmarks-heading" className={H2}>
              What the calculator compares you with
            </h2>
            <p className={LEAD}>
              {`${BENCHMARKS.length} figures from ${studyIds.length} studies published in 2026`}, copied from each study&apos;s own page. Each one says what it divided by and which interactions it added up, and the calculator recounts your
              video the same way. Counting only likes and comments, the example above drops from {formatRate(engagementRate(TOTAL, EXAMPLE.views))} to{" "}
              {formatRate(engagementRate(LIKES_COMMENTS, EXAMPLE.views))} by views, which is why that matters.
            </p>
          </Reveal>

          <Reveal className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[720px] text-left text-body">
                <caption className="sr-only">Published engagement rate benchmarks for TikTok, Instagram Reels and YouTube Shorts</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Divided by
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Study
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Counts
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Rate
                    </th>
                  </tr>
                </thead>
                {ENGAGEMENT_PLATFORMS.map((p) => (
                  <tbody key={p.id} className="divide-y divide-cv-border border-t border-cv-border">
                    <tr className="bg-cv-bg-elevated">
                      <th scope="colgroup" colSpan={4} className="px-4 py-2.5 text-label font-semibold text-cv-text-primary">
                        {p.name}
                      </th>
                    </tr>
                    {BENCHMARKS.filter((b) => b.platform === p.id).map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 align-top text-cv-text-secondary">{b.basis === "followers" ? p.audience : b.basis}</td>
                        <td className="px-4 py-3 align-top">
                          <span className="font-medium text-cv-text-primary">{ENGAGEMENT_STUDIES[b.study].name}</span>
                          <span className="block text-caption text-cv-text-tertiary">
                            {b.stat === "median" ? "Median" : "Average"} · {b.period}
                            {b.note ? ` · ${b.note}` : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-caption text-cv-text-secondary">{countsLabel(b.counts)}</td>
                        <td className="px-4 py-3 text-right align-top font-mono tabular-nums text-cv-text-primary">{formatPublished(b)}</td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              Most of these samples are brand accounts, because that&apos;s who buys the analytics tools that publish them. The TikTok figure by views also has a version per account size, and the
              calculator uses it when you enter your {ENGAGEMENT_PLATFORM_BY_ID.tiktok.audience}. Checked {CHECKED}.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal className="flex flex-col gap-6">
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">How to read the verdict</h3>
                <p className="mt-2 text-body text-cv-text-secondary">
                  None of the studies grades a rate as good or bad, so the verdict is ours: your rate divided by theirs. Within 15% below to 20% above is about typical, up to double is above,
                  more than double is well above. Under half is well below.
                </p>
              </div>
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">What it leaves out</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                  <li>
                    Watch time. Instagram names it first among its ranking signals, and no app counts it in engagement rate. The{" "}
                    <Link href={toolPath("retention-calculator")} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                      retention calculator
                    </Link>{" "}
                    measures it.
                  </li>
                  <li>Your niche. The studies average across topics, and a tutorial and a comedy sketch earn their interactions in different ways.</li>
                  <li>Your own history. The best benchmark is the median of your last ten videos. Run each one through and note the rates.</li>
                </ul>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
              <ul className="mt-3 flex flex-col gap-3 text-body">
                {studyIds.map((id) => {
                  const s = ENGAGEMENT_STUDIES[id];
                  return (
                    <li key={id}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
                        {s.name}, {s.title}
                      </a>
                      <span className="block text-caption text-cv-text-tertiary">
                        {s.published} · {s.sample}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Reveal>
          </div>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">So what counts as a good engagement rate?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                The numbers for each app, why Reels benchmarks run from 0.30% to 3.31%, why bigger accounts aren&apos;t always lower, and what raises a rate without engagement bait.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Read the guide
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="The formula, the denominators and why each study gets its own comparison." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Measure more videos. Make them faster."
            lead="Give CreatVid a topic and get a scripted, voiced vertical video with word-by-word captions in minutes. Schedule it straight to TikTok, Instagram, YouTube, Facebook or Threads, or download the MP4."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see how it works:{" "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
              {" · "}
              <Link href={BEST_TIME} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Best time to post
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

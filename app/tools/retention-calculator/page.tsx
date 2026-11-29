import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { RetentionCalculator } from "../../components/tools/retention/RetentionCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { CREATVID, andList } from "@/lib/content/competitors";
import {
  EXAMPLE,
  MOMENTS_MINIMUM,
  QUOTES,
  RETENTION_CHECKED,
  RETENTION_PLATFORMS,
  RETENTION_SOURCES,
  formatDuration,
  formatPct,
  percentViewed,
  viewsForYpp,
  watchHours,
  type SourceId,
} from "@/lib/content/retention";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Everything is calculated in the browser, so the page itself is static.
export const dynamic = "force-static";

const TOOL = getTool("retention-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Audience Retention Calculator: % Viewed & Drop-Offs";
const DESCRIPTION =
  "Work out average percentage viewed from watch time on YouTube, Shorts, TikTok or Reels, then find where viewers drop off and what to fix first. Free.";
const GUIDE = postPath("audience-retention");
const HOOKS = postPath("viral-hooks-for-shorts");
const OG_IMAGE = contentOgImage("tool-retention-calculator.jpg", "Audience retention calculator for YouTube, Shorts, TikTok and Reels - CreatVid");
const CHECKED = new Date(`${RETENTION_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const n = (x: number): string => Math.round(x).toLocaleString("en-US");
const APV = formatPct(percentViewed(EXAMPLE.avg, EXAMPLE.length));
const LEN = formatDuration(EXAMPLE.length);
const AVD = formatDuration(EXAMPLE.avg);
const HOURS = watchHours(EXAMPLE.views, EXAMPLE.avg);
const [YPP_NOW] = viewsForYpp(EXAMPLE.avg);

const FORMULAS = [
  {
    label: "Average percentage viewed",
    formula: "average view duration ÷ video length × 100",
    worked: `${AVD} ÷ ${LEN} = ${APV}`,
    use: "The number to compare across your videos. YouTube shows it; TikTok and Instagram report an average watch time in seconds, so on those two you work it out.",
  },
  {
    label: "Average view duration",
    formula: "total watch time ÷ views",
    worked: `${n(HOURS * 60)} min ÷ ${n(EXAMPLE.views)} = ${AVD}`,
    use: "Use it when an export gives you total watch time or play time instead of the average.",
  },
  {
    label: "Watch hours",
    formula: "views × average view duration ÷ 60 minutes",
    worked: `${n(EXAMPLE.views)} × ${AVD} = ${n(HOURS)} h`,
    use: "What a long video adds toward the Partner Program's watch-hour bar.",
  },
  {
    label: "Stayed past the opening",
    formula: "100 − skip rate",
    worked: "100 − 35% = 65%",
    use: "Instagram reports who skipped in the first 3 seconds; YouTube reports who stayed. Flip one to compare the two.",
  },
];

const FAQS = [
  {
    q: "How do you calculate audience retention?",
    a: `Divide the average view duration by the video's length and multiply by 100. That's the average percentage viewed, the single number YouTube uses for retention. An ${LEN} video watched for ${AVD} on average has ${APV} retention. For one moment in the video, read the retention graph instead: it shows the share still watching at each second.`,
  },
  {
    q: "How do I find average view duration on TikTok or Instagram?",
    a: "Both call it average watch time. On TikTok it's in TikTok Studio under the video's More insights; on Instagram, open the Reel and tap View insights. Neither app turns it into a percentage, which is why the calculator asks for the video's length too.",
  },
  {
    q: "What is a good audience retention rate?",
    a: "None of the apps publishes one, so judge a video against your own recent videos of a similar length. Our guide to increasing audience retention explains how.",
  },
  {
    q: "Why is my average percentage viewed over 100%?",
    a: "Because viewers watched parts of the video more than once. It happens most on Shorts, TikToks and Reels that loop. YouTube says the views of one segment can exceed the video's view count because the same viewer may watch portions of it several times.",
  },
  {
    q: "What's the difference between skip rate and retention?",
    a: "Skip rate only covers the opening. Instagram defines it as the percentage of views where people skipped the Reel within the first 3 seconds. Retention covers the whole video. A Reel can have a low skip rate and still lose most people by the middle, which is what the Find the drop tab shows.",
  },
  {
    q: "Are my numbers saved or sent anywhere?",
    a: "No. Everything is worked out in your browser and nothing leaves the page.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "audience retention calculator",
    "retention rate calculator",
    "average percentage viewed calculator",
    "average view duration calculator",
    "youtube retention calculator",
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

export default function RetentionCalculatorPage(): React.ReactElement {
  const sourceIds = [...new Set(RETENTION_PLATFORMS.flatMap((p) => p.sources))] as SourceId[];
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
            <span className="text-cv-accent">Audience retention</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type a video&apos;s length and average watch time to get its average percentage viewed, the retention number TikTok and Instagram give you in seconds rather than as a share. Then read five points off its
            retention graph to find where people leave and what to change first.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Metric names checked ${CHECKED}`, "YouTube, Shorts, TikTok and Reels", "Free, runs in your browser"].map((p) => (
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
          <RetentionCalculator />
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="formula-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="formula-heading" className={H2}>
              The audience retention formula
            </h2>
            <p className={LEAD}>
              Audience retention is the share of a video people watch. As one number it&apos;s the average percentage viewed: average view duration divided by length. Here&apos;s an {LEN} YouTube
              video with {n(EXAMPLE.views)} views and a {AVD} average, worked four ways.
            </p>
          </Reveal>
          <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {FORMULAS.map((f, i) => (
              <Reveal as="li" key={f.label} delay={i * 0.06} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <p className="text-title font-semibold text-cv-text-primary">{f.label}</p>
                  <p className="mt-1 font-mono text-caption text-cv-text-secondary">{f.formula}</p>
                  <p className="mt-2 font-mono text-body tabular-nums text-cv-accent">{f.worked}</p>
                  <p className="mt-2 text-body-lg text-cv-text-secondary">{f.use}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="metrics-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="metrics-heading" className={H2}>
              Where each app shows retention
            </h2>
            <p className={LEAD}>
              The four apps measure the same thing under different names. YouTube reports a percentage; TikTok and Instagram report an average watch time in seconds. These are the names and definitions from each company&apos;s own pages, so you
              know which number to type.
            </p>
          </Reveal>

          <Reveal className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[760px] text-left text-body">
                <caption className="sr-only">Retention metrics on YouTube, YouTube Shorts, TikTok and Instagram Reels</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      App
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Average time
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Opening
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Where
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
                  {RETENTION_PLATFORMS.map((p) => (
                    <tr key={p.id}>
                      <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">
                        {p.name}
                      </th>
                      <td className="px-4 py-3">
                        <span className="font-medium text-cv-text-primary">{p.watchLabel}</span>
                        <span className="block text-caption text-cv-text-secondary">{p.watchDefinition}</span>
                      </td>
                      <td className="px-4 py-3">
                        {p.first ? (
                          <>
                            <span className="font-medium text-cv-text-primary">{p.first.label}</span>
                            <span className="block text-caption text-cv-text-secondary">{p.first.definition}</span>
                          </>
                        ) : p.finish ? (
                          <>
                            <span className="font-medium text-cv-text-primary">No opening metric; {p.finish.label}</span>
                            <span className="block text-caption text-cv-text-secondary">{p.finish.definition}</span>
                          </>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-caption text-cv-text-secondary">{p.where.join(" › ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              YouTube&apos;s key-moments report needs a video at least {MOMENTS_MINIMUM.seconds} seconds long with {MOMENTS_MINIMUM.views}+ views. At this example&apos;s {AVD}{" "}
              average, the channel&apos;s long videos would need about {n(YPP_NOW.views)} views in a year to reach the Partner Program&apos;s {n(YPP_NOW.hours)} watch hours; the{" "}
              <Link href={toolPath("youtube-money-calculator")} className="text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
                YouTube money calculator
              </Link>{" "}
              plans the whole channel&apos;s path. Checked {CHECKED}.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal className="flex flex-col gap-6">
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">Why there&apos;s no &ldquo;good&rdquo; score</h3>
                <p className="mt-2 text-body text-cv-text-secondary">
                  YouTube, TikTok and Instagram don&apos;t publish a target. YouTube compares a video with your own: &ldquo;{QUOTES.ytTypical}&rdquo; A 45-second Short and a 20-minute video
                  can&apos;t share a bar, so the calculator doesn&apos;t invent one.
                </p>
              </div>
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">How Find the drop reads the line</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                  <li>The opening is judged on its own, because every video loses most people there. YouTube: &ldquo;{QUOTES.ytTaper}.&rdquo;</li>
                  <li>After that, each quarter is compared with a smooth taper drawn from the opening point down to the lowest later point, the way a healthy line flattens.</li>
                  <li>The quarter that loses the most beyond that taper is your leak; a line that goes up is a part people rewound.</li>
                </ul>
              </div>
            </Reveal>
            <Reveal delay={0.08}>
              <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
              <ul className="mt-3 flex flex-col gap-3 text-body">
                {sourceIds.map((id) => (
                  <li key={id}>
                    <a
                      href={RETENTION_SOURCES[id].href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary"
                    >
                      {RETENTION_SOURCES[id].label}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-caption text-cv-text-tertiary">Checked {CHECKED}.</p>
            </Reveal>
          </div>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">Found the drop. Now what?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                The six shapes a retention graph takes, what each one means and the edit that fixes it, for long videos, Shorts, TikTok and Reels.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How to increase retention
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="The formula, where each app keeps the numbers, and what the calculator can't tell you." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Test a new version tonight"
            lead={`Give CreatVid a topic and get a scripted, voiced video of ${CREATVID.lengths} with word-by-word captions in minutes. Schedule it to ${andList(CREATVID.publishTo)}, or download the MP4.`}
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or start with the opening:{" "}
              <Link href={HOOKS} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Viral hook examples
              </Link>
              {" · "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

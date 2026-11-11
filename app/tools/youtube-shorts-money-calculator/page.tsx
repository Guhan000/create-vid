import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { ShortsMoneyCalculator, type CalculatorParams } from "../../components/tools/shorts-money/ShortsMoneyCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { RATES_CHECKED, REGIONS, SOURCES, formatRpm } from "@/lib/content/shorts-pay";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("youtube-shorts-money-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Shorts Money Calculator (2026 Rates)";
const DESCRIPTION =
  "See what your Shorts can earn from engaged views and where your viewers live. 2026 RPM ranges, a views-for-a-goal planner and a YPP check. Free.";
const GUIDE = postPath("how-much-does-youtube-pay-for-shorts");
const OG_IMAGE = contentOgImage("tool-youtube-shorts-money-calculator.jpg", "YouTube Shorts money calculator - CreatVid");
const CHECKED = new Date(`${RATES_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const FAQS = [
  {
    q: "Why does the calculator ask for engaged views, not views?",
    a: "Since March 31, 2025 the public view count on a Short goes up the moment it starts playing. Payouts use engaged views, the ones where people kept watching past the first moments. Plug in the public count and you'll overestimate, sometimes by a lot.",
  },
  {
    q: "Why is there no niche dropdown?",
    a: "YouTube pools Shorts ad money per country and splits it by each creator's share of engaged views there. A finance Short and a gaming Short watched in the same country earn from the same pool. Niche still matters, but mostly through who watches, so the calculator asks where your viewers are.",
  },
  {
    q: "How close will my real payout be?",
    a: "Treat the middle figure as a planning number, not a forecast. Pool size moves with ad demand, so Q4 months tend to pay more and January less. Your own RPM in YouTube Studio after two or three months is the number to trust.",
  },
  {
    q: "Does using music in my Shorts lower what I earn?",
    a: "Not directly. YouTube credits you with all the engaged views on your Short whether it has music or not. Music shrinks the shared pool for everyone, because part of the money goes to licensing, so the effect on any one creator is small.",
  },
  {
    q: "Are my numbers saved or sent anywhere?",
    a: "No. Everything is calculated in your browser. The numbers sit in the page address so you can bookmark or share an estimate, and that's all.",
  },
  {
    q: "What changes for Shorts monetization in 2027?",
    a: "From February 1, 2027, new applicants need 20 million Shorts views in 90 days (up from 10 million) to get ad revenue. Channels already in the program keep their status, but need at least 10 million Shorts views per 90 days to keep earning from Shorts feed ads.",
  },
];

const STUDIO = [
  { what: "Engaged views", where: "Analytics → Content → Shorts. Switch the metric from Views to Engaged views." },
  { what: "Where viewers are", where: "Analytics → Audience → Top geographies. Round to the nearest 5%." },
  { what: "Your real RPM", where: "Analytics → Revenue → RPM. Once you have it, compare it with the blended RPM here." },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "youtube shorts money calculator",
    "youtube shorts earnings calculator",
    "shorts rpm calculator",
    "how much do youtube shorts pay calculator",
    "youtube shorts revenue calculator",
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
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

function SourceLink({ source }: { source: { label: string; href: string } }): React.ReactElement {
  return (
    <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
      {source.label}
    </a>
  );
}

export default async function ShortsMoneyCalculatorPage({ searchParams }: { searchParams: Promise<CalculatorParams> }): Promise<React.ReactElement> {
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
            YouTube Shorts <span className="text-cv-accent">money</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Put in your engaged views and where your viewers live. You get a realistic monthly range, the views you&apos;d need for a goal, and whether you qualify to be paid at all.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Rates checked ${CHECKED}`, "Built on YouTube's own payout rules", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Calculator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <ShortsMoneyCalculator params={await searchParams} />
        </div>
      </section>

      {/* Where the inputs come from: rows, not cards, so it reads like a checklist next to Studio */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="studio-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="studio-heading" className={H2}>
              Get your real numbers from YouTube Studio
            </h2>
            <p className={LEAD}>Two minutes in Analytics makes the estimate far more useful than a guess. Haven&apos;t started yet? Use a preset and a target instead.</p>
          </Reveal>
          <dl className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {STUDIO.map((s, i) => (
              <Reveal key={s.what} delay={i * 0.06}>
                <div className="grid grid-cols-1 gap-1 py-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-title font-semibold text-cv-text-primary">{s.what}</dt>
                  <dd className="text-body-lg text-cv-text-secondary">{s.where}</dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="method-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="method-heading" className={H2}>
              How the estimate is worked out
            </h2>
            <p className={LEAD}>
              Ads in the Shorts feed are pooled per country. YouTube splits that pool by each creator&apos;s share of engaged views in that country, and you keep 45% of your slice.
              So the two things that move your number are how many engaged views you get and where they come from.
            </p>
          </Reveal>

          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal>
              <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
                <table className="w-full min-w-[460px] text-left text-body">
                  <caption className="sr-only">Estimated Shorts RPM per 1,000 engaged views, after YouTube&apos;s cut</caption>
                  <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Viewers in</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">Low</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">Typical</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">High</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cv-border">
                    {REGIONS.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                          {r.label}
                          <span className="block text-caption font-normal text-cv-text-tertiary">{r.examples}</span>
                        </th>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{formatRpm(r.rpm.low)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">{formatRpm(r.rpm.mid)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{formatRpm(r.rpm.high)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-caption text-cv-text-tertiary">
                Per 1,000 engaged views, after YouTube&apos;s cut. YouTube doesn&apos;t publish Shorts RPM, so these are estimates from public creator reports, checked {CHECKED}.
              </p>
            </Reveal>

            <Reveal delay={0.08} className="flex flex-col gap-6">
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">What it leaves out</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                  <li>Views on Shorts YouTube doesn&apos;t count as original, like unedited clips, re-uploads and bare compilations.</li>
                  <li>Views from before you joined the program and accepted the Shorts module.</li>
                  <li>YouTube Premium revenue, memberships, Super Thanks, Shopping and sponsors.</li>
                  <li>
                    Long videos, which earn from their own ads at a much higher rate. The{" "}
                    <Link href={toolPath("youtube-money-calculator")} className="text-cv-text-primary underline-offset-4 hover:underline">
                      YouTube money calculator
                    </Link>{" "}
                    estimates those by niche.
                  </li>
                  <li>
                    Other apps. TikTok pays on different rules, worked out by the{" "}
                    <Link href={toolPath("tiktok-money-calculator")} className="text-cv-text-primary underline-offset-4 hover:underline">
                      TikTok money calculator
                    </Link>
                    , and we compare all three in{" "}
                    <Link href={postPath("tiktok-vs-youtube-shorts-vs-reels-pay")} className="text-cv-text-primary underline-offset-4 hover:underline">
                      TikTok vs Shorts vs Reels pay
                    </Link>
                    .
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body">
                  {[SOURCES.monetization, SOURCES.ypp, SOURCES.expandedYpp, SOURCES.ypp2027, SOURCES.viewCount, SOURCES.countryRpm, SOURCES.averageRpm].map((s) => (
                    <li key={s.href}>
                      <SourceLink source={s} />
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">Want the full picture?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                Our guide walks through YouTube&apos;s own payout example, three real-world channel scenarios and what actually raises your Shorts RPM.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How much YouTube pays for Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the calculator works and what the numbers mean." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="More Shorts, same hours"
            lead="Shorts pay per engaged view, so output matters. Give CreatVid a topic and get a scripted, voiced, captioned Short back in minutes."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see how it works:{" "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
              {" · "}
              <Link href={postPath("how-to-make-faceless-youtube-shorts")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                How to make faceless Shorts
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

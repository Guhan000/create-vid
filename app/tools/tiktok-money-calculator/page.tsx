import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { TikTokMoneyCalculator, type CalculatorParams } from "../../components/tools/tiktok-money/TikTokMoneyCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { formatRpm } from "@/lib/content/shorts-pay";
import { MARKETS, MARKET_RPM, NICHES, RATES_CHECKED, RULES, SOURCES } from "@/lib/content/tiktok-pay";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("tiktok-money-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "TikTok Money Calculator (2026 Creator Rewards)";
const DESCRIPTION =
  "Estimate TikTok Creator Rewards pay from your real views: only 1-minute videos, qualified views and program countries count. 2026 RPMs, free.";
const GUIDE = postPath("tiktok-vs-youtube-shorts-vs-reels-pay");
const OG_IMAGE = contentOgImage("tool-tiktok-money-calculator.jpg", "TikTok money calculator - CreatVid");
const CHECKED = new Date(`${RATES_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const FAQS = [
  {
    q: "Why does TikTok pay so little for my view count?",
    a: "Because most of your view counter isn't paid. Creator Rewards only pays on videos at least a minute long, only for qualified views (unique For You views watched past the first few seconds), and creators report nothing for viewers outside the program's eight countries. A million views can shrink to a few hundred thousand paid ones. The \"Per 1K total views\" line in the calculator shows what your counter is really worth.",
  },
  {
    q: "Do TikTok videos under one minute make any money?",
    a: "Not from Creator Rewards. Shorter videos can still earn from LIVE gifts, TikTok Shop commissions, Subscriptions and brand deals, and the same clip can earn ad money on YouTube Shorts, which pays for any length. If you want Creator Rewards money, aim for 61 to 90 seconds.",
  },
  {
    q: "Why does the calculator pay $0 for viewers in Canada, Australia or India?",
    a: "Creator Rewards runs in eight countries: the US, UK, Germany, France, Japan, South Korea, Brazil and Mexico. Creators report that views from elsewhere don't earn, which hurts English-language accounts with big Canadian or Australian audiences. Your own Creator Rewards dashboard is the final word, so compare it with the estimate once you're in.",
  },
  {
    q: "When does TikTok pay Creator Rewards?",
    a: `Rewards are worked out in the month after you earn them and paid on the ${RULES.payoutDay}th, once your balance is at least $${RULES.payoutMin} under the US terms. So January's views are paid around February ${RULES.payoutDay}th. If you earn less than $${RULES.payoutMin} a month, the calculator tells you how many months your first payout takes.`,
  },
  {
    q: "Is Creator Rewards the same as the old Creator Fund?",
    a: "No. The Creator Fund paid a few cents per 1,000 views on any video and closed in the US, UK, Germany and France on December 16, 2023. Its replacement, the Creativity Program, became Creator Rewards in March 2024: videos of a minute or more only, paid by a formula that weighs originality, how long people watch, search value and engagement. That's why the rates are many times higher, and why short clips no longer earn from it.",
  },
  {
    q: "Are my numbers saved or sent anywhere?",
    a: "No. Everything is calculated in your browser. The numbers sit in the page address so you can bookmark or share an estimate, and that's all.",
  },
];

const FUNNEL = [
  {
    step: "Total views",
    what: "Every play your counter shows: replays, profile visits, shared links, viewers anywhere in the world.",
  },
  {
    step: "Videos over a minute",
    what: `TikTok's terms only reward videos of at least ${RULES.minSeconds} seconds. A 45-second hit can rack up millions of views and earn nothing from this program.`,
  },
  {
    step: "Qualified views",
    what: `Unique For You views watched ${RULES.forYouSeconds}+ seconds, not from ads, promotion or bots. Each video also has to pass ${RULES.perVideoQualified.toLocaleString("en-US")} of them before it earns.`,
  },
  {
    step: "Program countries",
    what: "Creators report that only viewers in the eight program countries are paid, at very different rates per country.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "tiktok money calculator",
    "tiktok creator rewards calculator",
    "tiktok earnings calculator",
    "tiktok rpm calculator",
    "how much does tiktok pay calculator",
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

export default async function TikTokMoneyCalculatorPage({ searchParams }: { searchParams: Promise<CalculatorParams> }): Promise<React.ReactElement> {
  const paidMarkets = MARKETS.filter((m) => m.id !== "other");
  const multipliers = NICHES.filter((n) => n.factor !== 1);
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
            TikTok <span className="text-cv-accent">money</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Most TikTok calculators multiply your view count by one rate. Creator Rewards doesn&apos;t pay that way. Put in your views, how many are on videos over a minute and where your viewers live, and see what actually gets paid.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Rates checked ${CHECKED}`, "Built on TikTok's Creator Rewards terms", "Free, nothing to sign up for"].map((p) => (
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
          <TikTokMoneyCalculator params={await searchParams} />
        </div>
      </section>

      {/* The funnel: why the counter overstates pay. Numbered rows, read top to bottom. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="funnel-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="funnel-heading" className={H2}>
              Why your view count isn&apos;t what TikTok pays on
            </h2>
            <p className={LEAD}>
              Four filters sit between the number under your video and your payout. Each one is a slider in the calculator, so you can see which filter is costing you the most.
            </p>
          </Reveal>
          <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {FUNNEL.map((f, i) => (
              <Reveal key={f.step} delay={i * 0.06}>
                <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[2rem_180px_minmax(0,1fr)] sm:gap-6">
                  <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-title font-semibold text-cv-text-primary">{f.step}</span>
                  <span className="col-start-2 text-body-lg text-cv-text-secondary sm:col-start-3">{f.what}</span>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="method-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="method-heading" className={H2}>
              How the estimate is worked out
            </h2>
            <p className={LEAD}>
              TikTok sets an RPM per video from originality, how long people watch, search value and engagement, then pays it on qualified views. It doesn&apos;t publish rates, so the calculator uses the typical
              RPM creators report for each market, adjusted for your niche.
            </p>
          </Reveal>

          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal className="flex flex-col gap-8">
              <div>
                <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
                  <table className="w-full min-w-[460px] text-left text-body">
                    <caption className="sr-only">Estimated Creator Rewards RPM per 1,000 qualified views</caption>
                    <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-semibold">Viewers in</th>
                        <th scope="col" className="px-4 py-3 text-right font-semibold">Low</th>
                        <th scope="col" className="px-4 py-3 text-right font-semibold">Typical</th>
                        <th scope="col" className="px-4 py-3 text-right font-semibold">High</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cv-border">
                      {paidMarkets.map((m) => (
                        <tr key={m.id}>
                          <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                            {m.label}
                            <span className="block text-caption font-normal text-cv-text-tertiary">{m.examples}</span>
                          </th>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{formatRpm(m.rpm.low)}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">{formatRpm(m.rpm.mid)}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{formatRpm(m.rpm.high)}</td>
                        </tr>
                      ))}
                      <tr>
                        <th scope="row" className="px-4 py-3 font-medium text-cv-text-secondary">
                          Everywhere else
                          <span className="block text-caption font-normal text-cv-text-tertiary">Not in the program</span>
                        </th>
                        <td colSpan={3} className="px-4 py-3 text-right font-mono text-cv-text-tertiary">
                          $0
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-caption text-cv-text-tertiary">
                  Per 1,000 qualified views. Typical is the reported per-country figure averaged within each group; low and high are the month-to-month swing creators report. Estimates, checked {CHECKED}.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="text-title font-semibold text-cv-text-primary">Reported per country</h3>
                  <dl className="mt-3 flex flex-col gap-1.5 text-body">
                    {MARKET_RPM.map((c) => (
                      <div key={c.country} className="flex items-baseline gap-2">
                        <dt className="text-cv-text-secondary">{c.country}</dt>
                        <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" aria-hidden />
                        <dd className="font-mono tabular-nums text-cv-text-primary">
                          {c.estimate ? "~" : ""}
                          {formatRpm(c.rpm)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div>
                  <h3 className="text-title font-semibold text-cv-text-primary">Niche adjustment</h3>
                  <dl className="mt-3 flex flex-col gap-1.5 text-body">
                    {multipliers.map((n) => (
                      <div key={n.id} className="flex items-baseline gap-2">
                        <dt className="text-cv-text-secondary">{n.label}</dt>
                        <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" aria-hidden />
                        <dd className="font-mono tabular-nums text-cv-text-primary">×{n.factor.toFixed(2)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.08} className="flex flex-col gap-6">
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">What it leaves out</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                  <li>LIVE gifts, Subscriptions, Series and TikTok Shop commissions. They can pay more than Creator Rewards, but don&apos;t depend on views the same way.</li>
                  <li>Brand deals, which are usually the biggest line for accounts with a clear audience.</li>
                  <li>Per-video quality. TikTok gives each video its own RPM, so a few strong videos can beat the average this tool assumes.</li>
                </ul>
              </div>
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body">
                  {[SOURCES.terms, SOURCES.newsroom, SOURCES.qualified, SOURCES.marketRpm, SOURCES.rangeRpm, SOURCES.mexico].map((s) => (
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
              <p className="text-title font-semibold text-cv-text-primary">Posting the same video everywhere?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                We put one video through TikTok, YouTube Shorts and Instagram Reels and worked out each paycheck, plus which platform pays best for your audience.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              TikTok vs Shorts vs Reels pay
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the calculator works and what TikTok actually pays on." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Videos that clear the one-minute bar"
            lead="Give CreatVid a topic, pick 90 seconds, and get a scripted, voiced, captioned vertical video back in minutes. Schedule it straight to TikTok, YouTube, Instagram, Facebook or Threads, or download the MP4."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see how it works:{" "}
              <Link href="/for/tiktok" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI TikTok video generator
              </Link>
              {" · "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
              {" · "}
              <Link href={toolPath("youtube-shorts-money-calculator")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Shorts money calculator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { YouTubeMoneyCalculator } from "../../components/tools/youtube-money/YouTubeMoneyCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { formatRpm, formatUsd } from "@/lib/content/shorts-pay";
import {
  ALL_NICHE_MEDIAN,
  KIDS_MEDIAN,
  LONG_FORM_SHARE,
  MIDROLL_MIN_MINUTES,
  MIX_PRESETS,
  NICHES,
  NICHE_BY_ID,
  RATES_CHECKED,
  REGIONS,
  SEASONS,
  SOURCES,
  YPP,
  channelRpm,
  usRpm,
} from "@/lib/content/youtube-pay";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the edge page cache. A shared
// estimate's numbers (?v=…&niche=…) are read in the browser.
export const dynamic = "force-static";

const TOOL = getTool("youtube-money-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Money Calculator (2026 RPM by Niche)";
const DESCRIPTION =
  "Estimate YouTube ad earnings for long videos from your views, niche and where viewers live, with 2026 RPMs and a Partner Program check. Free, no sign-up.";
const SHORTS_CALC = toolPath("youtube-shorts-money-calculator");
const SHORTS_POST = postPath("how-much-does-youtube-pay-for-shorts");
const AI_POST = postPath("can-you-monetize-ai-videos-on-youtube");
const OG_IMAGE = contentOgImage("tool-youtube-money-calculator.jpg", "YouTube money calculator with RPM by niche - CreatVid");
const CHECKED = new Date(`${RATES_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const CHANGE_DATE = new Date(`${YPP.changeDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// Worked numbers for the FAQ, from the same math as the calculator.
const US_MIX = MIX_PRESETS[0];
const perMillion = (niche: keyof typeof NICHE_BY_ID): string => formatUsd(channelRpm(NICHE_BY_ID[niche], US_MIX.mix).mid * 1000);
const n = (x: number): string => x.toLocaleString("en-US");

const FAQS = [
  {
    q: "How much does YouTube pay per 1,000 views?",
    a: `For long videos, most channels earn somewhere between $1 and $15 per 1,000 views after YouTube's cut, and finance channels with US viewers can pass $20. That number is called RPM. Across 300 real monetized channels from every country, the median was about ${formatRpm(ALL_NICHE_MEDIAN)}. Your niche and where your viewers live move it more than anything else, which is why the calculator asks for both.`,
  },
  {
    q: "How much does YouTube pay for 1 million views?",
    a: `It depends on the niche far more than on the views. With a mostly US audience, a million long-form views comes to roughly ${perMillion("gaming")} for gaming, ${perMillion("education")} for education and ${perMillion("finance")} for personal finance, by the reported US rates. A million Shorts views pays a small fraction of that, because Shorts share a separate ad pool: use the Shorts money calculator for those.`,
  },
  {
    q: "What's the difference between RPM and CPM?",
    a: `CPM is what advertisers pay per 1,000 ad impressions, before YouTube takes its share, and only on views that showed an ad. RPM is what you actually earn per 1,000 views of any kind, after the split (you keep ${Math.round(LONG_FORM_SHARE * 100)}% of watch-page ad revenue on long videos), and it includes YouTube Premium money. RPM is the number to plan with. It's always lower than CPM.`,
  },
  {
    q: "How many subscribers do you need to get paid on YouTube?",
    a: `For ad revenue you need ${n(YPP.subs)} subscribers plus ${n(YPP.watchHours)} public watch hours in the last 12 months (or 10 million Shorts views in 90 days). From ${CHANGE_DATE}, new applicants need ${n(YPP.watchHours2027)} watch hours or 20 million Shorts views instead; channels already in the program keep their place. Fan funding (memberships, Super Thanks) opens earlier, at ${YPP.fanSubs} subscribers, ${YPP.fanUploads} uploads in 90 days and ${n(YPP.fanWatchHours)} watch hours.`,
  },
  {
    q: "Why is my real RPM lower than the calculator says?",
    a: `Usually one of three things. A big share of viewers outside the US, UK, Canada and Australia; videos under ${MIDROLL_MIN_MINUTES} minutes, which can't carry mid-roll ads; or a January dip, when RPM often falls 30 to 50% after the holiday peak. If you're already monetized, type your own RPM from YouTube Studio into the calculator and it uses that instead.`,
  },
  {
    q: "Which YouTube niche pays the most?",
    a: `Personal finance and investing, then legal and real estate, business and tech, because advertisers there sell high-priced products. Reported US RPMs run $${NICHE_BY_ID.finance.us.low} to $${NICHE_BY_ID.finance.us.high}+ for finance against $${NICHE_BY_ID.music.us.low} to $${NICHE_BY_ID.music.us.high} for music. Kids' content is the lowest: videos made for kids can't show personalized ads, and the 300-channel study's kids & teens median was ${formatRpm(KIDS_MEDIAN)}.`,
  },
  {
    q: "Are my numbers saved or sent anywhere?",
    a: "No. Everything is worked out in your browser. Once you change an input, the numbers sit in the page address so you can bookmark or share the estimate, and that's all.",
  },
];

const RPM_STEPS = [
  { step: "Advertisers bid", what: "Each ad on your video is sold at auction. CPM is the price per 1,000 impressions, and finance and software advertisers bid the most." },
  { step: "Not every view shows an ad", what: "Ad blockers, Premium viewers and viewers nobody bids on see no ad. Videos under 8 minutes can't carry mid-rolls, so they show fewer." },
  { step: `You keep ${Math.round(LONG_FORM_SHARE * 100)}%`, what: "YouTube keeps 45% of the net watch-page ad revenue on long videos. Premium subscribers' fees are shared by watch time on top." },
  { step: "RPM = your pay per 1,000 views", what: "Total revenue divided by every view, with or without an ad. It's always below CPM, and it's the number the calculator works in." },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "youtube money calculator",
    "youtube earnings calculator",
    "youtube rpm calculator",
    "youtube revenue calculator",
    "how much does youtube pay calculator",
    "youtube income calculator",
    "youtube rpm by niche",
  ],
  alternates: { canonical: PATH },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: PATH, title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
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

/** Four bars, one per quarter, height = the seasonal factor the calculator applies. */
function SeasonBars(): React.ReactElement {
  const order = ["q1", "typical", "q3", "q4"] as const;
  const bars = order.map((id) => SEASONS.find((s) => s.id === id)!);
  const max = Math.max(...bars.map((b) => b.factor));
  return (
    <figure className="flex flex-col gap-3">
      <div
        role="img"
        aria-label="YouTube RPM by quarter compared with a typical month: January to March about 40% lower, April to June typical, July to September about 15% higher, October to December about 45% higher."
        className="flex h-56 items-end gap-3 rounded-xl border border-cv-border bg-cv-bg-elevated px-4 pb-4 pt-8 sm:gap-6 sm:px-8"
      >
        {bars.map((b) => (
          <div key={b.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <span className="font-mono text-caption tabular-nums text-cv-text-primary">×{b.factor.toFixed(2)}</span>
            <span
              className={b.id === "q4" ? "w-full rounded-t-md bg-cv-accent" : b.id === "q1" ? "w-full rounded-t-md bg-cv-text-tertiary" : "w-full rounded-t-md bg-cv-accent/50"}
              style={{ height: `${(b.factor / max) * 100}%` }}
            />
            <span className="text-caption font-medium text-cv-text-secondary">{b.months}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Seasonal factor against a typical month, the middle of each reported swing ({SEASONS.filter((s) => s.id !== "typical").map((s) => `${s.months} ${s.swing}`).join(", ")}). Estimates.
      </figcaption>
    </figure>
  );
}

export default function YouTubeMoneyCalculatorPage(): React.ReactElement {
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
            YouTube <span className="text-cv-accent">money</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            A million views can pay $2,000 or $25,000. The difference is your niche, where your viewers live and the month you post. Put those in and see what your long videos would earn from ads, and whether your watch hours clear the Partner Program bar, which doubles for new channels in February.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Rates checked ${CHECKED}`, `${NICHES.length} niches, ${REGIONS.length} audience regions`, "Free, nothing to sign up for"].map((p) => (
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
          <YouTubeMoneyCalculator />
        </div>
      </section>

      {/* RPM by niche: the table people search for, with the real-channel medians beside the reported US ranges. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="niche-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="niche-heading" className={H2}>
              YouTube RPM by niche in 2026
            </h2>
            <p className={LEAD}>
              Reported US rates for long videos run from ${NICHE_BY_ID.music.us.low} per 1,000 views for music to over ${NICHE_BY_ID.finance.us.high} for personal finance. Real channels with viewers all over the world earn far less: the median across 300 monetized channels was {formatRpm(ALL_NICHE_MEDIAN)}. The two columns are the ceiling and the floor most channels land between.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border bg-cv-bg-deep">
              <table className="w-full min-w-[640px] text-left text-body">
                <caption className="sr-only">YouTube long-form RPM by niche: reported US range, typical, real-channel median and views to earn $1,000</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Niche</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">US RPM</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Typical</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Median, all countries</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">US views for $1,000</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {NICHES.map((niche) => {
                    const r = usRpm(niche);
                    return (
                      <tr key={niche.id}>
                        <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                          {niche.label}
                        </th>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">
                          ${niche.us.low}–${niche.us.high}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">{formatRpm(r.mid)}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">
                          {niche.median ? `${formatRpm(niche.median.value)}${niche.median.fewChannels ? "*" : ""}` : "–"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{n(Math.round(1_000_000 / r.mid / 1000) * 1000)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              USD per 1,000 long-form views, after YouTube&apos;s share. US RPM: creator-reported ranges for US viewers; typical is the middle. Median: AIR Media-Tech&apos;s 300 channels, May 2025 to May 2026, all countries, matched to the nearest category (* fewer than ten channels; – not in the study). Estimates, checked {CHECKED}.
            </p>
          </Reveal>
        </div>
      </section>

      {/* RPM vs CPM: numbered steps from advertiser bid to creator pay. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="rpm-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="rpm-heading" className={H2}>
              RPM vs CPM: why your CPM isn&apos;t your pay
            </h2>
            <p className={LEAD}>
              CPM is the advertiser&apos;s price per 1,000 ad impressions. RPM is what you earn per 1,000 views after YouTube&apos;s cut, counting views that never showed an ad. A $20 CPM often turns into a single-digit RPM, and only RPM tells you what a view is worth.
            </p>
          </Reveal>
          <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {RPM_STEPS.map((f, i) => (
              <Reveal key={f.step} delay={i * 0.06}>
                <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[2rem_200px_minmax(0,1fr)] sm:gap-6">
                  <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-title font-semibold text-cv-text-primary">{f.step}</span>
                  <span className="col-start-2 text-body-lg text-cv-text-secondary sm:col-start-3">{f.what}</span>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Audience + season: the two multipliers on top of the niche rate. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="audience-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="audience-heading" className={H2}>
              How much a view is worth by country and month
            </h2>
            <p className={LEAD}>
              The same video earns about seven times more from a US viewer than from one in India, and about 45% more in December than in a typical spring month. The calculator applies both on top of your niche&apos;s US rate.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <div className="cv-scroll-fade-x rounded-lg border border-cv-border bg-cv-bg-deep">
                <table className="w-full min-w-[420px] text-left text-body">
                  <caption className="sr-only">Share of the US rate a view earns by audience region</caption>
                  <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Viewers in</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">Reported RPM</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">vs US</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cv-border">
                    {REGIONS.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                          {r.label}
                          <span className="block text-caption font-normal text-cv-text-tertiary">{r.examples}</span>
                        </th>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{r.reported ?? "no data"}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">
                          {Math.round(r.factor * 100)}%{r.assumed ? "*" : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-caption text-cv-text-tertiary">
                Reported creator RPM per 1,000 views for countries in each group, all niches. &quot;vs US&quot; is each group&apos;s midpoint over the US midpoint. *No published figure; we assume the Latin America rate.
              </p>
            </Reveal>
            <Reveal delay={0.06}>
              <SeasonBars />
            </Reveal>
          </div>
        </div>
      </section>

      {/* Partner Program: today vs Feb 2027. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="ypp-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="ypp-heading" className={H2}>
              When YouTube starts paying you
            </h2>
            <p className={LEAD}>
              Ads switch on when you join the YouTube Partner Program: {n(YPP.subs)} subscribers and {n(YPP.watchHours)} public watch hours in 12 months today. From {CHANGE_DATE}, new applicants need {n(YPP.watchHours2027)} hours. Views before you join never pay, so the calculator shows how long your current pace takes to qualify. Every requirement, what counts toward each number and how to apply are in our{" "}
              <Link href={postPath("youtube-monetization-requirements")} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                guide to YouTube monetization requirements
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[620px] text-left text-body">
                <caption className="sr-only">YouTube Partner Program thresholds for long-form channels</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Tier</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Subscribers</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Watch hours (12 months)</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Unlocks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  <tr className="align-top">
                    <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">Fan funding</th>
                    <td className="px-4 py-3 font-mono text-cv-text-secondary">{n(YPP.fanSubs)}</td>
                    <td className="px-4 py-3 font-mono text-cv-text-secondary">
                      {n(YPP.fanWatchHours)} <span className="font-sans text-caption text-cv-text-tertiary">+ {YPP.fanUploads} uploads in 90 days</span>
                    </td>
                    <td className="px-4 py-3 text-cv-text-secondary">Memberships, Super Thanks, Shopping. Not ads.</td>
                  </tr>
                  <tr className="align-top">
                    <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">Ads, today</th>
                    <td className="px-4 py-3 font-mono text-cv-text-secondary">{n(YPP.subs)}</td>
                    <td className="px-4 py-3 font-mono text-cv-text-secondary">{n(YPP.watchHours)}</td>
                    <td className="px-4 py-3 text-cv-text-secondary">Watch-page ads and Premium revenue</td>
                  </tr>
                  <tr className="align-top">
                    <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">Ads, from {CHANGE_DATE}</th>
                    <td className="px-4 py-3 font-mono text-cv-text-secondary">{n(YPP.subs)}</td>
                    <td className="px-4 py-3 font-mono text-cv-text-primary">{n(YPP.watchHours2027)}</td>
                    <td className="px-4 py-3 text-cv-text-secondary">Same, for new applicants. Current partners are grandfathered.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              Each tier can also be met with Shorts views instead of watch hours (3 million, 10 million, then 20 million in 90 days). Watch time from the Shorts feed doesn&apos;t count toward the hours.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <h3 className="text-title font-semibold text-cv-text-primary">What it leaves out</h3>
              <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                <li>Shorts ad revenue, which comes from a shared pool at a much lower rate. The <Link href={SHORTS_CALC} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">Shorts money calculator</Link> handles those views.</li>
                <li>Sponsorships, affiliate links and memberships, which pay many channels more than ads do.</li>
                <li>Video length. Videos of {MIDROLL_MIN_MINUTES} minutes or more can carry mid-roll ads and tend to earn more per view than the typical rate.</li>
                <li>Taxes. These are before-tax figures; in the US, YouTube pay is self-employment income.</li>
              </ul>
            </Reveal>
            <Reveal delay={0.06}>
              <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
              <ul className="mt-3 flex flex-col gap-2 text-body">
                {[SOURCES.nicheUs, SOURCES.country, SOURCES.medians, SOURCES.ypp2027, SOURCES.yppHelp, SOURCES.rpmHelp, SOURCES.midroll].map((s) => (
                  <li key={s.href}>
                    <SourceLink source={s} />
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">Posting Shorts too?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                Shorts pay from a shared pool at cents per 1,000 views, not dollars. Here&apos;s how that money moves, with YouTube&apos;s own worked example.
              </p>
            </div>
            <Link href={SHORTS_POST} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How much YouTube pays for Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Rates, the Partner Program and what the calculator assumes." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Grow the channel while the long videos earn"
            lead="Shorts are how new viewers find a channel. Give CreatVid a topic and get a scripted, voiced, captioned 30 to 90 second video back in minutes, then schedule it to YouTube."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or read first:{" "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
              {" · "}
              <Link href={AI_POST} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Can you monetize AI videos?
              </Link>
              {" · "}
              <Link href="/videos/ai-finance" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI finance video generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { FaqList, HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize, type Crumb } from "../components/content/json-ld";
import { Reveal } from "../components/landing/Reveal";
import { MODE_PAGE_LINKS } from "../components/seo/mode-pages";
import { H2, LEAD, SECTION, SectionHead } from "../components/seo/section-head";
import { buttonClasses } from "../components/ui/Button";
import { EarningsCalculator, type CalculatorPlan } from "./EarningsCalculator";
import { AFFONSO_COOKIE_DAYS, AFFONSO_PORTAL_URL } from "@/lib/affiliate/program";
import { PUBLIC_BILLING_PLANS, getBillingPlan } from "@/lib/billing/credits";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, ArrowUpRight, Check, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build; the same HTML for every visitor.
export const dynamic = "force-static";

const PATH = "/affiliates";
const PERCENT = 20;
const SUPPORT_EMAIL = "support@creatvid.com";
const TITLE = "CreatVid Affiliate Program: 20% Recurring Commission for Life";
const DESCRIPTION = `Join the CreatVid affiliate program for free. Earn ${PERCENT}% of every subscription payment from the people you refer, for as long as they stay subscribed.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: PATH, title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const CALCULATOR_PLANS: CalculatorPlan[] = PUBLIC_BILLING_PLANS.map((p) => ({ id: p.id, name: p.name, monthlyPrice: p.monthlyPrice }));

/** "$9.80" on a plan's monthly price, from billing so it never drifts. */
function earnOn(planId: "creator" | "pro"): { name: string; price: number; earn: string } {
  const plan = getBillingPlan(planId);
  const price = plan?.monthlyPrice ?? 0;
  return { name: plan?.name ?? planId, price, earn: ((price * PERCENT) / 100).toFixed(2) };
}
const creator = earnOn("creator");
const pro = earnOn("pro");

const TERMS = [
  { value: `${PERCENT}%`, label: "of every subscription payment" },
  { value: "Lifetime", label: "paid for as long as they stay subscribed" },
  { value: `${AFFONSO_COOKIE_DAYS} days`, label: "for a click to turn into a sign-up" },
  { value: "$0", label: "to join, no subscription needed" },
];

const STEPS = [
  { title: "Join for free", body: "Sign up in the affiliate portal and get your personal referral link in about a minute." },
  { title: "Share your link", body: "Add it to your videos, descriptions, posts, newsletter, course or client recommendations." },
  { title: "Earn every month", body: `When someone subscribes through your link, you get ${PERCENT}% of each payment they make, renewals included.` },
];

const MODE_NOTES: Record<string, string> = {
  "/faceless-videos": "Script, voiceover, captions and visuals from a single topic.",
  "/ugc-videos": "AI presenters for product ads, reviews and testimonials.",
  "/3d-character-videos": "Animated 3D characters that talk and tell stories.",
  "/gameplay-videos": "Stories and narration over satisfying gameplay footage.",
  "/ai-film": "Multi-scene cinematic short films from one prompt.",
  "/ai-clip": "Single cinematic AI video clips for hooks and b-roll.",
};

const AUDIENCES = [
  { title: "YouTubers and short-form creators", body: "Show your audience the tool behind your Shorts, Reels and TikToks." },
  { title: "Side-hustle and faceless channel educators", body: "Recommend the workflow you teach for running a faceless channel." },
  { title: "Marketers and agencies", body: "Point clients to an easy way to make video ads and UGC content." },
  { title: "Bloggers and newsletter writers", body: "Add CreatVid to your AI tool roundups, tutorials and reviews." },
  { title: "Course creators and coaches", body: "Include it in lessons on content creation and online income." },
  { title: "Communities and AI tool reviewers", body: "Share honest comparisons and walkthroughs with your members." },
];

const ALLOWED = [
  "Tutorials, reviews and honest comparisons",
  "Videos and posts showing what you made with CreatVid",
  "Newsletters, blogs, courses and communities",
  "Paid ads that send people to your own content",
];

const NOT_ALLOWED = [
  "Referring yourself or using fake or duplicate accounts",
  "Bidding on CreatVid's name or misspellings in search ads",
  "Spam, unsolicited messages or misleading claims",
  "Promising guaranteed earnings, views or monetization",
];

const FAQS = [
  {
    q: "Who can join?",
    a: `Anyone with an audience, clients or a community. It's free, and you don't need a CreatVid subscription. If you already have a CreatVid account, you can also find your link under Affiliate in your dashboard.`,
  },
  {
    q: "How much can I earn?",
    a: `${PERCENT}% of every subscription payment, for as long as the customer stays subscribed. A referral on the ${creator.name} plan ($${creator.price}/month) earns you $${creator.earn} every month; on ${pro.name} ($${pro.price}/month), $${pro.earn} every month. Yearly plans earn ${PERCENT}% of the yearly payment. There's no cap.`,
  },
  {
    q: "What earns a commission?",
    a: "Monthly and yearly subscription payments, including every renewal. Credit top-ups and other one-time charges don't earn a commission.",
  },
  {
    q: "How long does a referral count?",
    a: `After someone clicks your link, they have ${AFFONSO_COOKIE_DAYS} days to sign up. Once they sign up, they stay linked to you, even if they subscribe weeks later.`,
  },
  {
    q: "What happens if a customer cancels or gets a refund?",
    a: "Commissions stop while they're not subscribed. If they subscribe again later, you earn again. Refunded or charged-back payments are removed from your earnings.",
  },
  {
    q: "How do I track my referrals?",
    a: "Your affiliate dashboard shows your clicks, sign-ups, paying customers and earnings as they happen.",
  },
  {
    q: "How do I get paid?",
    a: "Add your payout details in the affiliate portal. Commissions are paid out from there once they clear the refund window.",
  },
  {
    q: "Where can I promote CreatVid?",
    a: "Anywhere you have a real audience: YouTube, TikTok, Instagram, X, blogs, newsletters, courses and communities. See the program rules above for what's not allowed.",
  },
  {
    q: "Do I need to disclose that I'm an affiliate?",
    a: "Yes. Make it clear that you may earn a commission, for example with a short note next to your link. It's required in many countries, including under FTC rules in the US.",
  },
  {
    q: "Who handles taxes on my commissions?",
    a: "You do. Affiliates are independent partners, so report your commissions according to the tax rules where you live.",
  },
];

const CRUMBS: Crumb[] = [
  { name: "Home", path: "/" },
  { name: "Affiliate program", path: PATH },
];

const JSON_LD = serialize([
  { "@type": "WebPage", "@id": `${SITE_URL}${PATH}`, url: `${SITE_URL}${PATH}`, name: TITLE, description: DESCRIPTION, isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL } },
  breadcrumbLd(CRUMBS),
  faqLd(FAQS),
]);

const INLINE_LINK =
  "rounded-xs font-medium text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 transition-colors duration-fast hover:decoration-cv-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

function JoinButton({ className }: { className?: string }): React.ReactElement {
  return (
    <a href={AFFONSO_PORTAL_URL} className={buttonClasses({ size: "lg", className })}>
      Become an affiliate
      <ArrowUpRight aria-hidden />
    </a>
  );
}

export default function AffiliatesPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={JSON_LD}>
      {/* Hero */}
      <section className="relative overflow-hidden px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12" aria-labelledby="affiliates-heading">
        <HeroBackdrop />
        <div className="cv-animate-rise relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <p className="font-mono text-label font-semibold uppercase tracking-[0.12em] text-cv-accent">CreatVid affiliate program</p>
          <h1
            id="affiliates-heading"
            className="mt-4 max-w-[20ch] font-display text-[clamp(2.5rem,3.6vw+1rem,4.25rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Earn <span className="text-cv-accent">{PERCENT}% recurring</span> commission, for life
          </h1>
          <p className="mt-5 max-w-[600px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Recommend CreatVid to your audience, clients or community. Every time someone you refer pays for a subscription, you earn {PERCENT}% of it, month after month, for as long as they stay.
          </p>
          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <JoinButton />
            <a href="#earnings" className={buttonClasses({ variant: "secondary", size: "lg" })}>
              See what you could earn
            </a>
          </div>
          <p className="mt-5 text-label text-cv-text-secondary">
            Already on CreatVid?{" "}
            <Link href="/dashboard/affiliate" className={INLINE_LINK}>
              Get your link in the dashboard
            </Link>
          </p>

          <dl className="mt-14 grid grid-cols-2 border-y border-cv-border lg:grid-cols-4">
            {TERMS.map((t, i) => (
              <div
                key={t.label}
                className={[
                  "py-6 pr-4 lg:px-6 lg:first:pl-0",
                  i % 2 === 1 ? "border-l border-cv-border pl-4 lg:pl-6" : "",
                  i >= 2 ? "border-t border-cv-border lg:border-t-0" : "",
                  i === 2 ? "lg:border-l" : "",
                ].join(" ")}
              >
                <dt className="sr-only">{t.label}</dt>
                <dd>
                  <p className="font-display text-[clamp(1.75rem,2vw+1rem,2.75rem)] font-bold leading-none tracking-tight text-cv-accent">{t.value}</p>
                  <p className="mt-2 text-label text-cv-text-secondary sm:text-body">{t.label}</p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Earnings calculator */}
      <section id="earnings" className={SECTION} aria-labelledby="earnings-heading">
        <div className="mx-auto max-w-content">
          <SectionHead
            id="earnings-heading"
            title="See what you could earn"
            lead="Pick how many paying customers you refer and the plan they choose. Your commission repeats every month they stay subscribed."
          />
          <Reveal>
            <EarningsCalculator plans={CALCULATOR_PLANS} percent={PERCENT} defaultPlanId="creator" />
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section className={SECTION} aria-labelledby="how-heading">
        <div className="mx-auto max-w-content">
          <SectionHead id="how-heading" title="How it works" lead="Three steps to your first commission." />
          <ol className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 0.08} className="border-t border-cv-border-strong pt-6">
                  <span className="font-mono text-label font-semibold tabular-nums text-cv-accent">0{i + 1}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-cv-text-primary">{s.title}</h3>
                  <p className="mt-2 text-body leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{s.body}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What you're recommending */}
      <section className={SECTION} aria-labelledby="product-heading">
        <div className="mx-auto max-w-content">
          <SectionHead
            id="product-heading"
            title="Easy to recommend"
            lead="CreatVid turns an idea into a finished short video, then posts it to YouTube, TikTok, Instagram, Facebook and Threads. Your audience gets six ways to create."
          />
          <ul className="grid grid-cols-1 border-t border-cv-border sm:grid-cols-2 lg:grid-cols-3">
            {MODE_PAGE_LINKS.map((m) => (
              <li key={m.href} className="border-b border-cv-border">
                <Link
                  href={m.href}
                  className="group flex h-full flex-col gap-2 py-6 pr-4 transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent sm:pr-8"
                >
                  <span className="flex items-center gap-2 font-display text-lg font-semibold text-cv-text-primary">
                    {m.label}
                    <ArrowRight
                      className="size-4 text-cv-text-tertiary transition-transform duration-fast ease-cv group-hover:translate-x-0.5 group-hover:text-cv-accent motion-reduce:transition-none"
                      aria-hidden
                    />
                  </span>
                  <span className="text-body text-cv-text-secondary [text-wrap:pretty]">{MODE_NOTES[m.href]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Who it's for */}
      <section className={SECTION} aria-labelledby="who-heading">
        <div className="mx-auto max-w-content">
          <SectionHead id="who-heading" title="Who it's for" lead="If people ask you how to make videos, how to grow online or which AI tools to use, you're a fit." />
          <ul className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map((a, i) => (
              <li key={a.title}>
                <Reveal delay={(i % 3) * 0.06} className="border-t border-cv-border py-6">
                  <h3 className="font-display text-lg font-semibold text-cv-text-primary">{a.title}</h3>
                  <p className="mt-2 text-body leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{a.body}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Rules */}
      <section className={SECTION} aria-labelledby="rules-heading">
        <div className="mx-auto max-w-content">
          <SectionHead id="rules-heading" title="Program rules" lead="Keep it honest and it all counts. Commissions that break these rules are removed." />
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-12">
            <Reveal>
              <h3 className="text-body font-semibold text-cv-text-primary">Encouraged</h3>
              <ul className="mt-4 flex flex-col border-t border-cv-border">
                {ALLOWED.map((r) => (
                  <li key={r} className="flex items-start gap-3 border-b border-cv-border py-4 text-body text-cv-text-secondary">
                    <Check className="mt-0.5 size-4 shrink-0 text-cv-accent" strokeWidth={2.5} aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.08}>
              <h3 className="text-body font-semibold text-cv-text-primary">Not allowed</h3>
              <ul className="mt-4 flex flex-col border-t border-cv-border">
                {NOT_ALLOWED.map((r) => (
                  <li key={r} className="flex items-start gap-3 border-b border-cv-border py-4 text-body text-cv-text-secondary">
                    <X className="mt-0.5 size-4 shrink-0 text-cv-danger" strokeWidth={2.5} aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className={SECTION}>
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} headingId="affiliate-faq-heading" />
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-4 pb-20 sm:px-6 lg:px-10 lg:pb-28">
        <Reveal className="relative mx-auto max-w-content overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-surface px-6 py-14 text-center sm:px-10 lg:py-20">
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(ellipse 50% 70% at 50% 0%, rgba(201,162,39,0.18), transparent 70%)" }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-[560px]">
            <h2 className={H2}>Start earning {PERCENT}% for life</h2>
            <p className={LEAD}>Free to join. Get your link in a minute and share it anywhere you have an audience.</p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <JoinButton />
              <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonClasses({ variant: "secondary", size: "lg" })}>
                Questions? Email us
              </a>
            </div>
          </div>
        </Reveal>
      </section>
    </ContentShell>
  );
}

import { FacebookIcon, InstagramIcon, ThreadsIcon, TikTokIcon, YouTubeIcon } from "../icons/BrandIcons";
import { AI_VIDEO_MODELS } from "../icons/ModelMarks";
import { LoginPopupProvider } from "../LoginPopupProvider";
import { LandingFooter } from "../landing/LandingFooter";
import { LandingHeader } from "../landing/LandingHeader";
import type { ModePageContent, Presenter } from "./mode-pages";
import { ModeFeatures } from "./ModeFeatures";
import { ModeLooks } from "./ModeLooks";
import { ModeShowcase } from "./ModeShowcase";
import { resolvePresenters } from "./ModeMedia";
import { ModeCTA, ModeFAQ, ModeGuides, ModeNiches, ModeSteps, ModeTakeaways } from "./ModeSections";
import { ModeStudioForm } from "./ModeStudioForm";
import { ArrowDown, Check, ChevronRight } from "lucide-react";
import { SITE_NAME, SITE_URL, ogImage } from "@/lib/seo/site";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";

/** Page metadata for a mode page: title, description, canonical and social preview. */
export function buildModeMetadata(content: ModePageContent): Metadata {
  const { title, description, keywords } = content.meta;
  const image = ogImage(content.ogImage, `${content.hero.title} - CreatVid`);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: content.path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: content.path,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/** Same "Made for" tiles as the landing hero and the pricing card. */
const PLATFORMS = [
  { label: "YouTube", Icon: YouTubeIcon, tone: "text-cv-channel-youtube" },
  { label: "TikTok", Icon: TikTokIcon, tone: "text-cv-channel-tiktok" },
  { label: "Instagram", Icon: InstagramIcon, tone: "text-cv-channel-instagram" },
  { label: "Facebook", Icon: FacebookIcon, tone: "text-cv-channel-facebook" },
  { label: "Threads", Icon: ThreadsIcon, tone: "text-cv-text-primary" },
] as const;

function jsonLd(content: ModePageContent): string {
  const url = `${SITE_URL}${content.path}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: content.meta.title,
        description: content.meta.description,
        isPartOf: { "@type": "WebSite", name: "CreatVid", url: SITE_URL },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: content.breadcrumb, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: content.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  }).replace(/</g, "\\u003c");
}

/** Title with its accent phrase picked out in the brand gold. */
function AccentTitle({ title, accent }: { title: string; accent: string }): React.ReactElement {
  const at = title.indexOf(accent);
  if (at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <span className="text-cv-accent">{accent}</span>
      {title.slice(at + accent.length)}
    </>
  );
}

function ModeHero({ content, presenters }: { content: ModePageContent; presenters: Presenter[] }): React.ReactElement {
  const { hero } = content;
  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pb-24 lg:pt-10" aria-labelledby="mode-heading">
      {/* faint grid, faded toward the edges (same as the landing hero) */}
      <div
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_40%_30%,black,transparent)]"
        style={{
          backgroundImage:
            "linear-gradient(var(--cv-grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--cv-grid-line) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
        aria-hidden
      />
      {/* soft gold aura behind the studio panel */}
      <div
        className="pointer-events-none absolute -top-40 right-0 h-[620px] w-[960px] max-w-full opacity-90"
        style={{ background: "radial-gradient(ellipse at 60% 40%, rgba(201,162,39,0.26), transparent 65%)" }}
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-16">
        <div className="cv-animate-fade-up min-w-0 lg:pt-6">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center gap-1.5 text-caption text-cv-text-tertiary">
              <li>
                <Link href="/" className="transition-colors hover:text-cv-text-primary">
                  Home
                </Link>
              </li>
              <li aria-hidden>
                <ChevronRight className="size-3" />
              </li>
              <li aria-current="page" className="text-cv-text-secondary">
                {content.breadcrumb}
              </li>
            </ol>
          </nav>
          <h1
            id="mode-heading"
            className="font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            <AccentTitle title={hero.title} accent={hero.accent} />
          </h1>
          <p className="mt-5 max-w-[560px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            {hero.lead}
          </p>
          <ul className="mt-6 flex flex-col gap-3">
            {hero.points.map((p) => (
              <li key={p} className="flex items-center gap-3 text-body text-cv-text-primary">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated">
                  <Check className="size-3" strokeWidth={2.5} aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <dl className="mt-8 grid max-w-[560px] grid-cols-2 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-4">
            {hero.facts.map((f) => (
              <div key={f.label} className="bg-cv-bg-surface px-4 py-3">
                <dt className="sr-only">{f.label}</dt>
                <dd className="font-mono text-xl font-semibold text-cv-text-primary">{f.value}</dd>
                <dd className="text-caption text-cv-text-tertiary">{f.label}</dd>
              </div>
            ))}
          </dl>
          {content.heroModels ? (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-caption text-cv-text-tertiary">Models</span>
              {AI_VIDEO_MODELS.map(({ name, Icon }) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-elevated/70 px-3 py-1 text-label font-semibold text-cv-text-primary"
                >
                  <Icon className="size-3.5" />
                  {name}
                </span>
              ))}
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-caption text-cv-text-tertiary">
            <span>Made for</span>
            <span className="sr-only">{PLATFORMS.map((p) => p.label).join(", ")}</span>
            <span className="flex items-center gap-1.5" aria-hidden>
              {PLATFORMS.map(({ label, Icon, tone }) => (
                <span
                  key={label}
                  title={label}
                  className="flex size-7 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep/60"
                >
                  <Icon className={cn("size-3.5", tone)} />
                </span>
              ))}
            </span>
            <a
              href="#examples"
              className="ml-auto hidden items-center gap-1.5 text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary lg:inline-flex"
            >
              See examples
              <ArrowDown className="size-4" aria-hidden />
            </a>
          </div>
        </div>

        <div className="cv-animate-fade-up min-w-0" style={{ animationDelay: "0.12s" }}>
          <ModeStudioForm content={content} presenters={presenters} />
        </div>
      </div>
    </section>
  );
}

/** Template for the public SEO mode pages. Content comes from ./content/. */
export function ModePage({ content }: { content: ModePageContent }): React.ReactElement {
  const presenters = content.form.presenters ? resolvePresenters() : [];
  return (
    <LoginPopupProvider>
      <div className="min-h-screen bg-cv-bg-deep text-cv-text-primary antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(content) }} />
        <LandingHeader />
        <main id="main">
          <ModeHero content={content} presenters={presenters} />
          <ModeTakeaways content={content} />
          <ModeShowcase content={content} />
          <ModeLooks content={content} />
          <ModeFeatures content={content} presenters={presenters} />
          <ModeSteps content={content} />
          <ModeNiches content={content} />
          <ModeGuides content={content} />
          <ModeFAQ content={content} />
          <ModeCTA content={content} />
        </main>
        <LandingFooter />
      </div>
    </LoginPopupProvider>
  );
}

import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize, type Crumb } from "../../components/content/json-ld";
import { NicheBriefCard } from "../../components/niche/NicheBriefCard";
import { NicheCraft, NicheHooks, NicheSamples, NicheScript, NicheSettings, NicheSubgenres } from "../../components/niche/NicheSections";
import { MODE_PAGE_LINKS } from "../../components/seo/mode-pages";
import { contentOgImage } from "@/lib/content/assets";
import { getPost, postPath } from "@/lib/content/blog";
import { NICHES, getNiche, nicheCreateHref, nicheNoun, nichePath, type NicheEntry } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL, isoDateTime } from "@/lib/seo/site";
import { ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return NICHES.map((n) => ({ slug: n.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const niche = getNiche((await params).slug);
  if (!niche) return {};
  const { title, description, keywords } = niche.meta;
  const path = nichePath(niche.slug);
  const image = contentOgImage(niche.ogImage, niche.hero.title);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    // Drafts are reviewable at their URL but kept out of the index.
    robots: niche.status === "draft" ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

function crumbsFor(niche: NicheEntry): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Videos", path: "/videos" },
    { name: niche.name, path: nichePath(niche.slug) },
  ];
}

function nicheLd(niche: NicheEntry): string {
  const url = `${SITE_URL}${nichePath(niche.slug)}`;
  return serialize([
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: niche.meta.title,
      description: niche.meta.description,
      dateModified: isoDateTime(niche.updatedAt),
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    },
    {
      "@type": "SoftwareApplication",
      name: `${niche.hero.title} by ${SITE_NAME}`,
      url,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
    },
    breadcrumbLd(crumbsFor(niche)),
    faqLd(niche.faqs),
  ]);
}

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

/** Next steps: the matching guide, tool and mode page. */
function Related({ niche }: { niche: NicheEntry }): React.ReactElement | null {
  const post = niche.related.blog ? getPost(niche.related.blog) : undefined;
  const tool = niche.related.tool ? getTool(niche.related.tool) : undefined;
  const mode = MODE_PAGE_LINKS.find((l) => l.href === niche.related.mode);
  const cards = [
    post && { kicker: "Guide", title: post.shortTitle, body: post.description, href: postPath(post.slug) },
    tool && { kicker: "Free tool", title: tool.name, body: tool.summary, href: toolPath(tool.slug) },
    mode && { kicker: "Video mode", title: mode.label, body: "Everything the generator can do, with sample videos.", href: mode.href },
    niche.related.extra,
  ].filter(Boolean) as { kicker: string; title: string; body: string; href: string }[];
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-section font-semibold text-cv-text-primary">
        Keep going
      </h2>
      <ul className={`mt-6 grid grid-cols-1 gap-4 ${cards.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"}`}>
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="group flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <span className="text-caption text-cv-text-tertiary">{c.kicker}</span>
              <span className="mt-1 text-title font-semibold text-cv-text-primary">{c.title}</span>
              <span className="mt-2 line-clamp-3 text-body text-cv-text-secondary">{c.body}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                Open
                <ArrowUpRight className="size-4" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function NichePage({ params }: Props): Promise<React.ReactElement> {
  const niche = getNiche((await params).slug);
  if (!niche) notFound();
  const { hero } = niche;

  return (
    <ContentShell jsonLd={nicheLd(niche)}>
      <section className="relative overflow-hidden px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12" aria-labelledby="niche-heading">
        <HeroBackdrop />
        <div className="relative mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-16">
          <div className="cv-animate-fade-up min-w-0 lg:pt-4">
            <Breadcrumbs crumbs={crumbsFor(niche)} className="mb-6" />
            <h1
              id="niche-heading"
              className="font-display text-[clamp(2.5rem,3.6vw+1rem,4.25rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
            >
              <AccentTitle title={hero.title} accent={hero.accent} />
            </h1>
            <p className="mt-5 max-w-[560px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{hero.lead}</p>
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
          </div>
          <div className="cv-animate-fade-up min-w-0" style={{ animationDelay: "0.12s" }}>
            <NicheBriefCard niche={niche} />
          </div>
        </div>
      </section>

      <NicheSamples niche={niche} />
      <NicheHooks niche={niche} />
      <NicheScript niche={niche} />
      <NicheSettings niche={niche} />
      <NicheSubgenres niche={niche} />
      <NicheCraft niche={niche} />

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-content py-16 lg:py-28">
          <FaqList faqs={niche.faqs} lead={niche.faqLead ?? `What creators ask before starting a ${nicheNoun(niche)} channel.`} />
        </div>
        <div className="mx-auto max-w-content pb-16 lg:pb-24">
          <Related niche={niche} />
        </div>
        <div className="mx-auto max-w-content pb-16 lg:pb-28">
          <ContentCTA
            title={`Make your first ${nicheNoun(niche)} video`}
            lead="Paste an idea, keep the suggested settings or change them, and render. Your first video is a few minutes away."
            href={nicheCreateHref(niche, niche.brief.value)}
          />
        </div>
      </div>
    </ContentShell>
  );
}

import { BlockHead, EdgeList, RelatedCards, Takeaways } from "../../components/compare/CompareParts";
import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { SourcesList, formatDay } from "../../components/content/SourcesList";
import { breadcrumbLd, faqLd, publisherLd, serialize, type Crumb } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { contentAssetUrl, contentOgImage } from "@/lib/content/assets";
import { COMPETITORS_CHECKED, CREATVID, orList, otherTool, usdPerMonth, type Competitor } from "@/lib/content/competitors";
import { ALTERNATIVES_PAGES, DEFAULT_COMPARE_CTA, alternativesPath, getAlternativesPage, getVsPage, vsPath, type AlternativesPage } from "@/lib/content/compare";
import { ModeGenerateButton } from "../../components/seo/ModeGenerateButton";
import { SITE_NAME, SITE_URL, isoDateTime } from "@/lib/seo/site";
import { ArrowUpRight, Check, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return ALTERNATIVES_PAGES.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

/** CreatVid's own card, built from the plans and the product, never typed by hand. */
const CREATVID_PICK: Competitor & { internal: string } = {
  slug: "creatvid",
  name: "CreatVid",
  url: SITE_URL,
  internal: "/faceless-videos",
  what: "Four short-video formats, each with its own create flow: faceless (stock, moving AI images or Animated AI Scenes), UGC, 3D character and gameplay stories.",
  startingPrice: {
    label: usdPerMonth(CREATVID.starter.monthlyPrice),
    note: `${CREATVID.starter.name}: ${CREATVID.starter.credits.toLocaleString("en-US")} credits, about ${CREATVID.starterVideos30} 30-second faceless videos`,
  },
  freePlan: "No free plan",
  autoPost: [...CREATVID.publishTo],
  bestFor: "Short-form creators who want faceless, UGC, 3D character or gameplay Shorts at a lower price, with a fixed credit cost per video.",
  watchOut: `Videos run ${CREATVID.lengths}, and there's no free plan to try it before you pay.`,
  sources: [],
};

type Pick = Competitor & { internal?: string; highlights?: string[] };

/** A pick's card data; CreatVid's card also gets the page's reasons it beats the competitor. */
function pickFor(slug: string, page?: AlternativesPage): Pick {
  if (slug !== "creatvid") return otherTool(slug);
  const card = page?.creatvidCard;
  return {
    ...CREATVID_PICK,
    what: card?.what ?? CREATVID_PICK.what,
    bestFor: card?.bestFor ?? CREATVID_PICK.bestFor,
    startingPrice: CREATVID_PICK.startingPrice && card?.priceNote ? { ...CREATVID_PICK.startingPrice, note: card.priceNote } : CREATVID_PICK.startingPrice,
    internal: page?.creatvidPath ?? CREATVID_PICK.internal,
    highlights: page?.creatvidHighlights,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getAlternativesPage((await params).slug);
  if (!page) return {};
  const { title, description, keywords } = page.meta;
  const path = alternativesPath(page.slug);
  const image = contentOgImage(page.ogImage, page.hero.title);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    robots: page.status === "draft" ? { index: false, follow: true } : undefined,
    openGraph: { type: "article", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images: [image], modifiedTime: isoDateTime(page.updatedAt) },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

function crumbsFor(page: AlternativesPage): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Compare", path: "/compare" },
    { name: page.hero.title, path: alternativesPath(page.slug) },
  ];
}

function pageLd(page: AlternativesPage): string {
  const url = `${SITE_URL}${alternativesPath(page.slug)}`;
  const picks = page.picks.map((slug) => pickFor(slug));
  return serialize([
    {
      "@type": "Article",
      "@id": url,
      mainEntityOfPage: url,
      headline: page.meta.title.replace(/ \| CreatVid$/, ""),
      description: page.meta.description,
      image: contentAssetUrl(`og/${page.ogImage}`),
      datePublished: isoDateTime(page.publishedAt),
      dateModified: isoDateTime(page.updatedAt),
      author: publisherLd(),
      publisher: publisherLd(),
      citation: [...page.sources, ...picks.flatMap((p) => p.sources)].map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.href })),
    },
    {
      "@type": "ItemList",
      name: page.hero.title,
      itemListOrder: "https://schema.org/ItemListUnordered",
      numberOfItems: picks.length,
      itemListElement: picks.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: { "@type": "SoftwareApplication", name: p.name, url: p.url, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser" },
      })),
    },
    breadcrumbLd(crumbsFor(page)),
    faqLd(page.faqs),
  ]);
}

function PickCard({ pick, index }: { pick: Pick; index: number }): React.ReactElement {
  const ours = pick.slug === "creatvid";
  const facts = [
    { label: "Starts at", value: pick.startingPrice ? pick.startingPrice.label : "Not shown on its site", note: pick.startingPrice?.note },
    { label: "Free plan", value: pick.freePlan },
    { label: "Posts to", value: pick.autoPost.length ? pick.autoPost.join(", ") : "No direct posting listed" },
  ];
  return (
    <article
      id={pick.slug}
      aria-labelledby={`${pick.slug}-name`}
      className={`scroll-mt-24 rounded-lg border bg-cv-bg-surface p-6 sm:p-8 ${ours ? "border-cv-gold-muted" : "border-cv-border"}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-label text-cv-text-secondary">{index + 1}.</span>
        <h3 id={`${pick.slug}-name`} className="text-section font-semibold text-cv-text-primary">
          {pick.name}
        </h3>
        {ours ? (
          <>
            <span className="rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2.5 py-0.5 text-caption font-semibold text-cv-accent">Top pick</span>
            <span className="text-caption text-cv-text-secondary">Our product</span>
          </>
        ) : null}
      </div>
      <p className="mt-3 max-w-prose-cv text-body-lg text-cv-text-primary [text-wrap:pretty]">{pick.what}</p>
      {pick.highlights ? (
        <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {pick.highlights.map((h) => (
            <li key={h} className="flex gap-3 text-body text-cv-text-primary">
              <Check className="mt-1 size-4 shrink-0 text-cv-accent" strokeWidth={2.5} aria-hidden />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border sm:grid-cols-3">
        {facts.map((f) => (
          <div key={f.label} className="bg-cv-bg-deep p-4">
            <dt className="text-caption text-cv-text-secondary">{f.label}</dt>
            <dd className="mt-1 text-body font-semibold text-cv-text-primary">{f.value}</dd>
            {f.note ? <dd className="mt-1 text-caption text-cv-text-secondary">{f.note}</dd> : null}
          </div>
        ))}
      </dl>
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Best for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{pick.bestFor}</p>
        </div>
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Watch out for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{pick.watchOut}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-cv-border pt-5 text-label">
        {pick.internal ? (
          <Link href={pick.internal} className="inline-flex items-center gap-1 font-medium text-cv-text-primary underline-offset-4 hover:underline">
            See how CreatVid works
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <a href={pick.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-cv-text-primary underline-offset-4 hover:underline">
            Visit {pick.name}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
        {pick.sources.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
            Source: {s.label}
          </a>
        ))}
      </div>
    </article>
  );
}

export default async function AlternativesPageView({ params }: Props): Promise<React.ReactElement> {
  const page = getAlternativesPage((await params).slug);
  if (!page) notFound();
  const picks = page.picks.map((slug) => pickFor(slug, page));
  const vsPage = page.vsSlug ? getVsPage(page.vsSlug) : undefined;
  const vs = vsPage ? vsPath(vsPage.slug) : null;
  const checked = page.checkedAt ?? COMPETITORS_CHECKED;
  const cta = page.ctaHref ?? DEFAULT_COMPARE_CTA;
  const others = picks.length - 1;

  return (
    <ContentShell jsonLd={pageLd(page)}>
      <section className="relative overflow-hidden px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-12" aria-labelledby="alt-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={crumbsFor(page)} className="mb-6" />
          <p className="font-mono text-caption text-cv-text-secondary">
            Checked <time dateTime={checked}>{formatDay(checked)}</time> · {picks.length} tools
          </p>
          <h1
            id="alt-heading"
            className="mt-3 max-w-[18ch] font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            {page.competitor} <span className="text-cv-accent">alternatives</span>
          </h1>
          <p className="mt-5 max-w-[680px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{page.hero.lead}</p>
          <div className="mt-10 max-w-[860px] rounded-lg border border-cv-gold-muted bg-cv-bg-surface p-6 sm:p-7">
            <p className="inline-flex rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2.5 py-0.5 text-caption font-semibold text-cv-accent">
              Our pick: CreatVid
            </p>
            <p className="mt-3 text-body-lg font-medium text-cv-text-primary [text-wrap:pretty]">{page.verdict}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <ModeGenerateButton href={cta} size="md">
                Try CreatVid
              </ModeGenerateButton>
              {vs ? (
                <Link href={vs} className="inline-flex items-center gap-1 text-label font-medium text-cv-text-primary underline-offset-4 hover:underline">
                  CreatVid vs {page.competitor}, row by row
                  <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-content flex-col gap-16 pb-16 lg:gap-24 lg:pb-24">
          <Takeaways items={page.takeaways} />

          {vsPage && vs ? (
            <section aria-labelledby="edge-heading">
              <BlockHead
                id="edge-heading"
                title={`Where CreatVid beats ${page.competitor}`}
                lead={page.edgeLead}
              />
              <EdgeList rows={vsPage.rows} them={page.competitor} />
              <p className="mt-4 text-body text-cv-text-secondary">
                Every row, including where {page.competitor} is ahead:{" "}
                <Link href={vs} className="font-medium text-cv-text-primary underline-offset-4 hover:underline">
                  CreatVid vs {page.competitor}
                </Link>
                .
              </p>
            </section>
          ) : null}

          <section aria-labelledby="glance-heading">
            <BlockHead id="glance-heading" title={`${page.competitor} alternatives at a glance`} lead="Entry prices as each tool's pricing page showed them. The cards below give the billing term and what the plan includes." />
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[720px] text-left text-body">
                <caption className="sr-only">{page.competitor} alternatives compared</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Tool</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Starts at</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Posts to</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
                  {picks.map((p) => (
                    <tr key={p.slug} className={p.slug === "creatvid" ? "bg-cv-accent-wash" : undefined}>
                      <th scope="row" className="px-4 py-4 font-semibold text-cv-text-primary">
                        <a href={`#${p.slug}`} className="underline-offset-4 hover:underline">
                          {p.name}
                        </a>
                        {p.slug === "creatvid" ? (
                          <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2 py-px align-middle text-caption font-semibold text-cv-accent">
                            <Check className="size-3" strokeWidth={3} aria-hidden />
                            Top pick
                          </span>
                        ) : null}
                      </th>
                      <td className="px-4 py-4 text-cv-text-primary">{p.bestFor}</td>
                      <td className="whitespace-nowrap px-4 py-4 font-mono text-cv-text-primary">{p.startingPrice ? p.startingPrice.label : "Not shown"}</td>
                      <td className="px-4 py-4 text-cv-text-primary">{p.autoPost.length ? p.autoPost.join(", ") : "Download only"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="why-heading">
            <BlockHead id="why-heading" title={`Why creators switch from ${page.competitor} to CreatVid`} lead={`${page.competitor} is a capable toolkit. These are the situations where CreatVid fits a short-form creator better.`} />
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {page.reasons.map((r, i) => (
                <li key={r.title}>
                  <Reveal delay={(i % 2) * 0.06} className="h-full">
                    <div className="h-full rounded-lg border border-cv-gold-muted bg-cv-bg-surface p-6">
                      <h3 className="flex items-start gap-2.5 text-title font-semibold text-cv-text-primary">
                        <Check className="mt-1 size-4 shrink-0 text-cv-accent" strokeWidth={2.5} aria-hidden />
                        {r.title}
                      </h3>
                      <p className="mt-2 text-body text-cv-text-primary">{r.body}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="picks-heading">
            <BlockHead
              id="picks-heading"
              title={`The ${picks.length} best ${page.competitor} alternatives`}
              lead={`CreatVid is our product and our top pick for short-form creators. The other ${others === 1 ? "one has" : `${others} are in no particular order; each has`} a different strength.`}
            />
            <div className="flex flex-col gap-6">
              {picks.map((p, i) => (
                <PickCard key={p.slug} pick={p} index={i} />
              ))}
            </div>
          </section>

          <section aria-labelledby="choose-heading">
            <BlockHead id="choose-heading" title="Which alternative should you choose?" />
            <ul className="divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              {page.howToChoose.map((c) => (
                <li key={c.need} className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <span className="text-body text-cv-text-primary">{c.need}</span>
                  <a href={`#${c.pick}`} className="shrink-0 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                    {pickFor(c.pick).name}
                  </a>
                </li>
              ))}
            </ul>
            {vs ? (
              <p className="mt-4 text-body text-cv-text-secondary">
                Weighing {page.competitor} against CreatVid in detail?{" "}
                <Link href={vs} className="font-medium text-cv-text-primary underline-offset-4 hover:underline">
                  Read CreatVid vs {page.competitor}
                </Link>
                .
              </p>
            ) : null}
          </section>

          <FaqList faqs={page.faqs} lead={`What people ask when they look for a ${page.competitor} alternative.`} />

          <SourcesList sources={page.sources} checked={checked} />

          <RelatedCards cards={page.related} />

          <ContentCTA
            title="Try the CreatVid way"
            lead={`Pick a format, type a topic and see the credit cost before you render. Schedule it to ${orList(CREATVID.publishTo)} when it's ready.`}
            href={cta}
          />
        </div>
      </div>
    </ContentShell>
  );
}

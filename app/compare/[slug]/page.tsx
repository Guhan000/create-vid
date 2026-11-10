import { AnswerSection, BlockHead, CompareTable, EdgeTally, PickCards, RelatedCards, Takeaways } from "../../components/compare/CompareParts";
import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { SourcesList, formatDay } from "../../components/content/SourcesList";
import { breadcrumbLd, faqLd, publisherLd, serialize, type Crumb } from "../../components/content/json-ld";
import { contentAssetUrl, contentOgImage } from "@/lib/content/assets";
import { COMPETITORS_CHECKED } from "@/lib/content/competitors";
import { DEFAULT_COMPARE_CTA, VS_PAGES, getVsPage, vsPath, type VsPage } from "@/lib/content/compare";
import { ModeGenerateButton } from "../../components/seo/ModeGenerateButton";
import { SITE_NAME, SITE_URL, isoDateTime } from "@/lib/seo/site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return VS_PAGES.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getVsPage((await params).slug);
  if (!page) return {};
  const { title, description, keywords } = page.meta;
  const path = vsPath(page.slug);
  const image = contentOgImage(page.ogImage, page.hero.title);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    // Drafts wait for the user's approval: reviewable, not indexed.
    robots: page.status === "draft" ? { index: false, follow: true } : undefined,
    openGraph: { type: "article", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images: [image], modifiedTime: isoDateTime(page.updatedAt) },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

function crumbsFor(page: VsPage): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Compare", path: "/compare" },
    { name: page.hero.title, path: vsPath(page.slug) },
  ];
}

function pageLd(page: VsPage): string {
  const url = `${SITE_URL}${vsPath(page.slug)}`;
  return serialize([
    {
      "@type": "Article",
      "@id": url,
      mainEntityOfPage: url,
      headline: page.hero.title,
      description: page.meta.description,
      image: contentAssetUrl(`og/${page.ogImage}`),
      datePublished: isoDateTime(page.publishedAt),
      dateModified: isoDateTime(page.updatedAt),
      author: publisherLd(),
      publisher: publisherLd(),
      about: [
        { "@type": "SoftwareApplication", name: SITE_NAME, url: SITE_URL, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser" },
        { "@type": "SoftwareApplication", name: page.competitor, url: page.competitorUrl, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser" },
      ],
      citation: page.sources.map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.href })),
    },
    breadcrumbLd(crumbsFor(page)),
    faqLd(page.faqs),
  ]);
}

export default async function VsComparePage({ params }: Props): Promise<React.ReactElement> {
  const page = getVsPage((await params).slug);
  if (!page) notFound();
  const { hero, verdict } = page;
  const [left, right] = hero.title.split(" vs ");
  const checked = page.checkedAt ?? COMPETITORS_CHECKED;
  const cta = page.ctaHref ?? DEFAULT_COMPARE_CTA;

  return (
    <ContentShell jsonLd={pageLd(page)}>
      <section className="relative overflow-hidden px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-12" aria-labelledby="vs-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={crumbsFor(page)} className="mb-6" />
          <p className="font-mono text-caption text-cv-text-secondary">
            Checked <time dateTime={checked}>{formatDay(checked)}</time>
          </p>
          <h1
            id="vs-heading"
            className="mt-3 font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            {left} <span className="text-cv-text-secondary">vs</span> {right}
          </h1>
          <p className="mt-5 max-w-[680px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{hero.lead}</p>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="rounded-lg border border-cv-gold-muted bg-cv-bg-surface p-6 sm:p-7">
              <p className="inline-flex rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2.5 py-0.5 text-caption font-semibold text-cv-accent">
                Our verdict: choose CreatVid
              </p>
              <p className="mt-3 text-body-lg font-medium text-cv-text-primary [text-wrap:pretty]">{verdict.creatvid}</p>
              <div className="mt-5">
                <ModeGenerateButton href={cta} size="md">
                  Try CreatVid
                </ModeGenerateButton>
              </div>
            </div>
            <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-7">
              <p className="text-caption font-semibold text-cv-text-secondary">When {page.competitor} fits instead</p>
              <p className="mt-3 text-body-lg text-cv-text-primary [text-wrap:pretty]">{verdict.them}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-content flex-col gap-16 pb-16 lg:gap-24 lg:pb-24">
          <Takeaways items={page.takeaways} />

          <section aria-labelledby="table-heading">
            <BlockHead
              id="table-heading"
              title={`CreatVid vs ${page.competitor}, feature by feature`}
              lead={`Every ${page.competitor} fact comes from its own website. Every CreatVid fact comes from our live plans and the product itself.`}
            />
            <EdgeTally rows={page.rows} them={page.competitor} />
            <CompareTable rows={page.rows} them={page.competitor} />
          </section>

          {page.sections.map((s, i) => (
            <AnswerSection key={s.title} id={`answer-${i}`} title={s.title} body={s.body} />
          ))}

          <section aria-labelledby="pick-heading">
            <BlockHead id="pick-heading" title={`Why creators choose CreatVid over ${page.competitor}`} />
            <PickCards
              cards={[
                { title: "Choose CreatVid if…", items: page.pickCreatvid, ours: true },
                { title: `${page.competitor} fits better if…`, items: page.pickThem },
              ]}
            />
          </section>

          <FaqList faqs={page.faqs} lead={`What people ask when choosing between CreatVid and ${page.competitor}.`} />

          <SourcesList sources={page.sources} checked={checked} />

          <RelatedCards cards={page.related} />

          <ContentCTA
            title="Make your first Short in CreatVid"
            lead="Type a topic, keep the suggested settings or change them, and see the credit cost before you render."
            href={cta}
          />
        </div>
      </div>
    </ContentShell>
  );
}

import { VideoLoop } from "../../components/blog/VideoLoop";
import { RelatedCards, Takeaways } from "../../components/compare/CompareParts";
import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { SourcesList, formatDay } from "../../components/content/SourcesList";
import { breadcrumbLd, faqLd, serialize, type Crumb } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { ModeGenerateButton } from "../../components/seo/ModeGenerateButton";
import { H2, LEAD, SECTION, SectionHead } from "../../components/seo/section-head";
import { contentOgImage } from "@/lib/content/assets";
import { AUDIENCES, audiencePath, getAudience, type AudienceEntry } from "@/lib/content/audiences";
import { n } from "@/lib/content/video-costs";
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
  return AUDIENCES.map((a) => ({ slug: a.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getAudience((await params).slug);
  if (!page) return {};
  const { title, description, keywords } = page.meta;
  const path = audiencePath(page.slug);
  const image = contentOgImage(page.ogImage, page.hero.title);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    robots: page.status === "draft" ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

function crumbsFor(page: AudienceEntry): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Videos", path: "/videos" },
    { name: page.hero.title, path: audiencePath(page.slug) },
  ];
}

function pageLd(page: AudienceEntry): string {
  const url = `${SITE_URL}${audiencePath(page.slug)}`;
  return serialize([
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: page.meta.title,
      description: page.meta.description,
      datePublished: isoDateTime(page.publishedAt),
      dateModified: isoDateTime(page.updatedAt),
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
      citation: page.sources.map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.href })),
    },
    {
      "@type": "SoftwareApplication",
      name: `${page.hero.title} by ${SITE_NAME}`,
      url,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
    },
    ...page.samples.map((s) => ({
      "@type": "VideoObject",
      name: s.label,
      description: `${s.label}, made in CreatVid for ${page.name}.`,
      thumbnailUrl: s.poster,
      contentUrl: s.video,
      uploadDate: isoDateTime(page.publishedAt),
    })),
    breadcrumbLd(crumbsFor(page)),
    faqLd(page.faqs),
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

export default async function AudiencePage({ params }: Props): Promise<React.ReactElement> {
  const page = getAudience((await params).slug);
  if (!page) notFound();
  const { hero, settings, rules, formats, workflow } = page;

  return (
    <ContentShell jsonLd={pageLd(page)}>
      <section className="relative overflow-hidden px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12" aria-labelledby="for-heading">
        <HeroBackdrop />
        <div className="relative mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-16">
          <div className="cv-animate-fade-up min-w-0 lg:pt-4">
            <Breadcrumbs crumbs={crumbsFor(page)} className="mb-6" />
            <h1
              id="for-heading"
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
            <div className="mt-8">
              <ModeGenerateButton href={page.cta.href}>{page.heroCta ?? "Make a Short"}</ModeGenerateButton>
            </div>
          </div>
          {/* Two real renders side by side; the third shows further down. */}
          <div className="cv-animate-fade-up grid min-w-0 grid-cols-2 gap-3 sm:gap-4" style={{ animationDelay: "0.12s" }}>
            {page.samples.slice(0, 2).map((s, i) => (
              <div key={s.video} className={i === 1 ? "mt-10" : undefined}>
                <VideoLoop src={s.video} poster={s.poster} label={s.label} aspect="9/16" priority={i === 0} className="rounded-xl" />
                <p className="mt-2 text-center text-caption text-cv-text-tertiary">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-content pb-4">
          <Takeaways items={page.takeaways} />
        </div>
      </div>

      <section className={SECTION} aria-labelledby="settings-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
          <Reveal className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="settings-heading" className={H2}>
              {settings.title}
            </h2>
            <p className={LEAD}>{settings.lead}</p>
          </Reveal>
          <dl className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {settings.items.map((s) => (
              <div key={s.label} className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6">
                <dt className="text-label text-cv-text-tertiary">{s.label}</dt>
                <dd>
                  <p className="text-body-lg font-semibold text-cv-text-primary">{s.value}</p>
                  <p className="mt-1 text-body text-cv-text-secondary">{s.why}</p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="rules-heading">
        <div className="mx-auto max-w-content">
          <SectionHead id="rules-heading" title={rules.title} lead={rules.lead} />
          <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rules.items.map((r, i) => (
              <li key={r.title}>
                <Reveal delay={(i % 3) * 0.05} className="h-full">
                  <div className="flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-deep p-6">
                    {r.date ? (
                      <time dateTime={r.date} className="font-mono text-caption text-cv-text-tertiary">
                        Since {formatDay(r.date)}
                      </time>
                    ) : (
                      <span className="font-mono text-caption text-cv-text-tertiary">Current rule</span>
                    )}
                    <h3 className="mt-2 text-title font-semibold text-cv-text-primary">{r.title}</h3>
                    <p className="mt-2 text-body text-cv-text-secondary">{r.body}</p>
                    {r.link ? (
                      <Link href={r.link.href} className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                        {r.link.label}
                        <ArrowUpRight className="size-4" aria-hidden />
                      </Link>
                    ) : null}
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={SECTION} aria-labelledby="formats-heading">
        <div className="mx-auto max-w-content">
          <SectionHead id="formats-heading" title={formats.title} lead={formats.lead} />
          <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
            <table className="w-full min-w-[600px] text-left text-body">
              <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Format</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Credits, 60s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cv-border bg-cv-bg-deep">
                {formats.items.map((f) => (
                  <tr key={f.mode}>
                    <th scope="row" className="px-4 py-4 font-semibold text-cv-text-primary">
                      <Link href={f.href} className="underline-offset-4 hover:underline">
                        {f.mode}
                      </Link>
                    </th>
                    <td className="px-4 py-4 text-cv-text-secondary">{f.bestFor}</td>
                    <td className="px-4 py-4 text-right font-mono text-cv-text-primary">{n(f.credits60)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className={`${SECTION} border-t border-cv-border`} aria-labelledby="workflow-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2 id="workflow-heading" className={H2}>
              {workflow.title}
            </h2>
            <p className={LEAD}>{workflow.lead}</p>
            <ol className="relative mt-10 flex flex-col gap-6">
              <span className="absolute bottom-4 left-4 top-4 w-px bg-cv-border-strong" aria-hidden />
              {workflow.steps.map((s, i) => (
                <li key={s.title} className="relative flex gap-5">
                  <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-mono text-label font-bold text-cv-text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-body-lg font-semibold text-cv-text-primary">{s.title}</p>
                    <p className="mt-1 text-body text-cv-text-secondary">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {page.samples[2] ? (
            <div className="mx-auto w-full max-w-[300px] lg:sticky lg:top-28 lg:self-start">
              <VideoLoop src={page.samples[2].video} poster={page.samples[2].poster} label={page.samples[2].label} aspect="9/16" className="rounded-xl" />
              <p className="mt-2 text-center text-caption text-cv-text-tertiary">{page.samples[2].label}, made in CreatVid</p>
            </div>
          ) : null}
        </div>
      </section>

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-content flex-col gap-16 py-16 lg:gap-24 lg:py-24">
          <FaqList faqs={page.faqs} lead={`What creators ask before making ${page.name} with AI.`} />
          <SourcesList sources={page.sources} checked={page.checkedAt} />
          <RelatedCards cards={page.related} />
          <ContentCTA title={page.cta.title} lead={page.cta.lead} href={page.cta.href} />
        </div>
      </div>
    </ContentShell>
  );
}

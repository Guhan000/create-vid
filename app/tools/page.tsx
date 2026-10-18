import { PostCard } from "../components/blog/PostParts";
import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, serialize } from "../components/content/json-ld";
import { FeaturedToolCard, UpcomingToolRow } from "../components/tools/ToolParts";
import { sortedPosts } from "@/lib/content/blog";
import { LIVE_TOOLS, TOOLS, toolPath } from "@/lib/content/tools";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo/site";
import type { Metadata } from "next";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TITLE = "Free Tools for Faceless Creators";
const DESCRIPTION =
  "Free, no-sign-up tools for TikTok, YouTube Shorts and Reels creators: a viral hook generator, Reddit post maker, Shorts money calculator and more.";

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: "/tools" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/tools",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Tools", path: "/tools" },
];

export default function ToolsIndexPage(): React.ReactElement {
  const upcoming = TOOLS.filter((t) => t.status === "soon");
  const guides = sortedPosts().slice(0, 2);
  const jsonLd = serialize([
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/tools`,
      name: TITLE,
      description: DESCRIPTION,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: LIVE_TOOLS.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t.name,
          url: `${SITE_URL}${toolPath(t.slug)}`,
        })),
      },
    },
    breadcrumbLd(CRUMBS),
  ]);

  return (
    <ContentShell jsonLd={jsonLd}>
      <section className="relative overflow-hidden px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16 lg:pt-12" aria-labelledby="tools-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tools-heading"
            className="max-w-[16ch] font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Free tools for <span className="text-cv-accent">faceless</span> creators
          </h1>
          <p className="mt-5 max-w-[580px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Make the pieces of your next Short in seconds. Free, and nothing to sign up for.
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10" aria-label="Available tools">
        <div className="mx-auto flex max-w-content flex-col gap-4">
          {LIVE_TOOLS.map((t) => (
            <FeaturedToolCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>

      {upcoming.length > 0 ? (
        <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="soon-heading">
          <div className="mx-auto max-w-content">
            <h2 id="soon-heading" className="text-section font-semibold text-cv-text-primary">
              On the way
            </h2>
            <p className="mt-2 text-body text-cv-text-secondary">The next tools we&apos;re building.</p>
            <ul className="mt-6 divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              {upcoming.map((t) => (
                <UpcomingToolRow key={t.slug} tool={t} />
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {guides.length > 0 ? (
        <section className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="guides-heading">
          <div className="mx-auto max-w-content">
            <h2 id="guides-heading" className="text-section font-semibold text-cv-text-primary">
              Guides that use these tools
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {guides.map((p) => (
                <div key={p.slug} className={guides.length === 1 ? "md:col-span-2" : undefined}>
                  <PostCard post={p} featured={guides.length === 1} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </ContentShell>
  );
}

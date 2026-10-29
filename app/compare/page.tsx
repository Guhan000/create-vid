import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, serialize } from "../components/content/json-ld";
import { liveComparePages } from "@/lib/content/compare";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TITLE = "Compare AI Video Tools: CreatVid vs the Rest";
const DESCRIPTION =
  "Honest, dated comparisons of AI short-video tools: prices, videos per plan, formats and posting, checked on each tool's own site. Where each one wins.";

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: "/compare" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: "/compare", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Compare", path: "/compare" },
];

export default function CompareHubPage(): React.ReactElement {
  const pages = liveComparePages();
  const jsonLd = serialize([
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/compare`,
      name: TITLE,
      description: DESCRIPTION,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: pages.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.shortTitle, url: `${SITE_URL}${p.path}` })),
      },
    },
    breadcrumbLd(CRUMBS),
  ]);

  return (
    <ContentShell jsonLd={jsonLd}>
      <section className="relative overflow-hidden px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16 lg:pt-12" aria-labelledby="compare-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="compare-heading"
            className="max-w-[18ch] font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Compare AI video <span className="text-cv-accent">tools</span>
          </h1>
          <p className="mt-5 max-w-[600px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Side-by-side comparisons and alternatives lists, with every price and feature checked on the tool&apos;s own site and dated. Where another tool is the better fit, we say so.
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Comparisons">
        <ul className="mx-auto grid max-w-content grid-cols-1 gap-4 md:grid-cols-2">
          {pages.map((p) => (
            <li key={p.path}>
              <Link
                href={p.path}
                className="group flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                <span className="text-title font-semibold text-cv-text-primary">{p.shortTitle}</span>
                <span className="mt-2 text-body text-cv-text-secondary">{p.summary}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                  Open
                  <ArrowUpRight className="size-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </ContentShell>
  );
}

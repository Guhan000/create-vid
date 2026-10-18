import { PostCard } from "../components/blog/PostParts";
import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, publisherLd, serialize } from "../components/content/json-ld";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { postPath, sortedPosts } from "@/lib/content/blog";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, isoDateTime } from "@/lib/seo/site";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TITLE = "Blog: Faceless Video Guides, Ideas & Growth Tips";
const DESCRIPTION =
  "Practical guides for faceless creators: how to make Reddit story, gameplay and AI videos, channel ideas, and what actually grows a Shorts or TikTok channel.";

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: "/blog" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/blog",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Blog", path: "/blog" },
];

export default function BlogIndexPage(): React.ReactElement {
  const posts = sortedPosts();
  const [featured, ...rest] = posts;
  const jsonLd = serialize([
    {
      "@type": "Blog",
      "@id": `${SITE_URL}/blog`,
      name: `${SITE_NAME} Blog`,
      description: DESCRIPTION,
      publisher: publisherLd(),
      blogPost: posts.map((p) => ({
        "@type": "BlogPosting",
        headline: p.title,
        url: `${SITE_URL}${postPath(p.slug)}`,
        datePublished: isoDateTime(p.publishedAt),
      })),
    },
    breadcrumbLd(CRUMBS),
  ]);

  return (
    <ContentShell jsonLd={jsonLd}>
      <section className="relative overflow-hidden px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16 lg:pt-12" aria-labelledby="blog-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="blog-heading"
            className="max-w-[16ch] font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Guides for <span className="text-cv-accent">faceless</span> creators
          </h1>
          <p className="mt-5 max-w-[580px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            How to make the formats that work on Shorts, TikTok and Reels, what to post, and how to grow a channel without showing your face.
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Posts">
        <div className="mx-auto flex max-w-content flex-col gap-4">
          {featured ? <PostCard post={featured} featured /> : null}
          {rest.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {LIVE_TOOLS.length > 0 ? (
        <section className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10" aria-labelledby="tools-heading">
          <div className="mx-auto flex max-w-content flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="tools-heading" className="text-section font-semibold text-cv-text-primary">
                Free tools for creators
              </h2>
              <p className="mt-2 max-w-[520px] text-body text-cv-text-secondary">
                No sign-up. Make the assets you need for your next video, right in the browser.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {LIVE_TOOLS.map((t) => (
                <Link
                  key={t.slug}
                  href={toolPath(t.slug)}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-cv-border-strong bg-cv-bg-elevated px-4 text-body font-semibold text-cv-text-primary transition-colors hover:bg-cv-bg-card"
                >
                  {t.name}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              ))}
              <Link
                href="/tools"
                className="inline-flex h-10 items-center px-2 text-body text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline"
              >
                All tools
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </ContentShell>
  );
}

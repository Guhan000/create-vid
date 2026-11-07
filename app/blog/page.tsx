import { PostCard } from "../components/blog/PostParts";
import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, publisherLd, serialize } from "../components/content/json-ld";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { postPath, sortedPosts, type BlogCategory } from "@/lib/content/blog";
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

/** Category sections, in page order. Ids are the jump-link anchors. */
const CATEGORIES: { id: string; name: BlogCategory; title: string }[] = [
  { id: "how-to", name: "How-to", title: "How to make it" },
  { id: "ideas", name: "Ideas", title: "What to post next" },
  { id: "money", name: "Money", title: "What it pays" },
  { id: "stats", name: "Stats", title: "The numbers" },
  { id: "comparisons", name: "Comparisons", title: "Tools compared" },
];

/** Tools linked at the bottom: the broad ones most readers need next. */
const BOTTOM_TOOLS = [
  "youtube-shorts-script-generator",
  "hook-generator",
  "youtube-shorts-title-generator",
  "video-ideas-generator",
  "hashtag-generator",
  "tiktok-money-calculator",
];

const CHIP =
  "inline-flex h-9 items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated/60 px-4 text-label font-medium text-cv-text-secondary transition-colors hover:border-cv-gold-muted hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Blog", path: "/blog" },
];

export default function BlogIndexPage(): React.ReactElement {
  const posts = sortedPosts();
  const [featured, ...rest] = posts;
  const sections = CATEGORIES.map((c) => ({ ...c, posts: rest.filter((p) => p.category === c.name) })).filter((c) => c.posts.length > 0);
  const bottomTools = BOTTOM_TOOLS.flatMap((slug) => LIVE_TOOLS.filter((t) => t.slug === slug));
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
          <nav aria-label="Post categories" className="mt-8 flex flex-wrap gap-2">
            {sections.map((c) => (
              <a key={c.id} href={`#${c.id}`} className={CHIP}>
                {c.name}
                <span className="font-mono text-caption text-cv-text-tertiary">{posts.filter((p) => p.category === c.name).length}</span>
              </a>
            ))}
          </nav>
        </div>
      </section>

      {featured ? (
        <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-20" aria-labelledby="latest-heading">
          <div className="mx-auto max-w-content">
            <h2 id="latest-heading" className="text-caption font-semibold uppercase tracking-[0.18em] text-cv-text-tertiary">
              Latest
            </h2>
            <div className="mt-4">
              <PostCard post={featured} featured />
            </div>
          </div>
        </section>
      ) : null}

      {sections.map((c) => (
        <section key={c.id} id={c.id} className="scroll-mt-24 px-4 pb-16 sm:px-6 lg:px-10 lg:pb-20" aria-labelledby={`${c.id}-heading`}>
          <div className="mx-auto max-w-content">
            <div className="border-t border-cv-border pt-10">
              <p className="text-caption text-cv-text-tertiary">
                {c.name} · {c.posts.length} {c.posts.length === 1 ? "post" : "posts"}
              </p>
              <h2 id={`${c.id}-heading`} className="mt-1 font-display text-[clamp(1.5rem,1.2vw+1rem,2rem)] font-bold leading-tight tracking-tight text-cv-text-primary">
                {c.title}
              </h2>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {c.posts.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          </div>
        </section>
      ))}

      {bottomTools.length > 0 ? (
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
              {bottomTools.map((t) => (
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
                All {LIVE_TOOLS.length} tools
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </ContentShell>
  );
}

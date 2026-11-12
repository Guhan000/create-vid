import { PostCard } from "../components/blog/PostParts";
import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, serialize } from "../components/content/json-ld";
import { ContentCTA } from "../components/content/ContentSections";
import { FeaturedToolCard, ToolCard, UpcomingToolRow } from "../components/tools/ToolParts";
import { sortedPosts } from "@/lib/content/blog";
import { LIVE_TOOLS, TOOLS, toolPath, type ToolEntry } from "@/lib/content/tools";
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

/** The three tools with the most traffic, shown large with their previews. */
const POPULAR = ["youtube-shorts-script-generator", "hook-generator", "tiktok-money-calculator"];

/** Category sections, in page order. Ids are the jump-link anchors. */
const CATEGORIES: { id: string; name: ToolEntry["category"]; title: string; lead: string }[] = [
  { id: "writing", name: "Writing", title: "Write the words", lead: "Scripts, hooks, titles, captions and descriptions for every part of a post." },
  { id: "story", name: "Story tools", title: "Story video assets", lead: "Reddit posts and text conversations ready to drop into a story video." },
  { id: "growth", name: "Channel growth", title: "Plan and grow a channel", lead: "Ideas to post next and calculators for what your views can earn." },
  { id: "video", name: "Video tools", title: "Plan the shot, check the frame", lead: "Prompts for AI video models, what the app UI covers and how your thumbnail looks before you post." },
];

const CHIP =
  "inline-flex h-9 items-center gap-2 rounded-full border border-cv-border-strong bg-cv-bg-elevated/60 px-4 text-label font-medium text-cv-text-secondary transition-colors hover:border-cv-gold-muted hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Tools", path: "/tools" },
];

export default function ToolsIndexPage(): React.ReactElement {
  const upcoming = TOOLS.filter((t) => t.status === "soon");
  const popular = POPULAR.flatMap((slug) => LIVE_TOOLS.filter((t) => t.slug === slug));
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
            {LIVE_TOOLS.length} tools that make the pieces of your next Short in seconds. Free, and nothing to sign up for.
          </p>
          <nav aria-label="Tool categories" className="mt-8 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const count = LIVE_TOOLS.filter((t) => t.category === c.name).length;
              return count > 0 ? (
                <a key={c.id} href={`#${c.id}`} className={CHIP}>
                  {c.name}
                  <span className="font-mono text-caption text-cv-text-tertiary">{count}</span>
                </a>
              ) : null;
            })}
          </nav>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-20" aria-labelledby="popular-heading">
        <div className="mx-auto max-w-content">
          <h2 id="popular-heading" className="text-caption font-semibold uppercase tracking-[0.18em] text-cv-text-tertiary">
            Most used
          </h2>
          <div className="mt-4 flex flex-col gap-4">
            {popular.map((t) => (
              <FeaturedToolCard key={t.slug} tool={t} />
            ))}
          </div>
        </div>
      </section>

      {CATEGORIES.map((c) => {
        const tools = LIVE_TOOLS.filter((t) => t.category === c.name);
        if (tools.length === 0) return null;
        return (
          <section key={c.id} id={c.id} className="scroll-mt-24 px-4 pb-16 sm:px-6 lg:px-10 lg:pb-20" aria-labelledby={`${c.id}-heading`}>
            <div className="mx-auto max-w-content">
              <div className="flex flex-col gap-2 border-t border-cv-border pt-10 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-caption text-cv-text-tertiary">
                    {c.name} · {tools.length} {tools.length === 1 ? "tool" : "tools"}
                  </p>
                  <h2 id={`${c.id}-heading`} className="mt-1 font-display text-[clamp(1.5rem,1.2vw+1rem,2rem)] font-bold leading-tight tracking-tight text-cv-text-primary">
                    {c.title}
                  </h2>
                </div>
                <p className="max-w-[420px] text-body text-cv-text-secondary sm:text-right">{c.lead}</p>
              </div>
              <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tools.map((t) => (
                  <li key={t.slug}>
                    <ToolCard tool={t} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Make the whole video">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Have the script? Get the whole video."
            lead="Paste your topic or script. CreatVid adds the voice, visuals, word-by-word captions and music, ready to post."
            href="/dashboard/create/faceless"
          />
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

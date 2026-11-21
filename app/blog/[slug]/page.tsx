import { TableOfContents } from "../../components/blog/TableOfContents";
import { AuthorCard, Byline, PostCard } from "../../components/blog/PostParts";
import { VideoLoop } from "../../components/blog/VideoLoop";
import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, publisherLd, serialize, type Crumb } from "../../components/content/json-ld";
import { MODE_PAGE_LINKS } from "../../components/seo/mode-pages";
import { AUTHORS } from "@/lib/content/authors";
import { BEST_LISTS, bestListSources } from "@/lib/content/best-lists";
import { getPost, postPath, relatedPosts, sortedPosts, type BlogPost } from "@/lib/content/blog";
import { STATS_BY_POST } from "@/lib/content/stats";
import { getTool, toolPath } from "@/lib/content/tools";
import { contentAssetUrl, contentOgImage } from "@/lib/content/assets";
import { SITE_NAME, SITE_URL, isoDateTime } from "@/lib/seo/site";
import { ArrowRight, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return sortedPosts().map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  const image = contentOgImage(post.ogImage, post.title);
  const path = postPath(post.slug);
  return {
    title: `${post.title} | ${SITE_NAME}`,
    description: post.description,
    keywords: post.keywords,
    authors: [{ name: AUTHORS[post.author].name }],
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      title: post.title,
      description: post.description,
      publishedTime: isoDateTime(post.publishedAt),
      modifiedTime: isoDateTime(post.updatedAt),
      authors: [AUTHORS[post.author].name],
      images: [image],
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, images: [image.url] },
  };
}

function crumbsFor(post: BlogPost): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
    { name: post.title, path: postPath(post.slug) },
  ];
}

function postLd(post: BlogPost): string {
  const url = `${SITE_URL}${postPath(post.slug)}`;
  const author = AUTHORS[post.author];
  return serialize([
    {
      "@type": "BlogPosting",
      "@id": url,
      mainEntityOfPage: url,
      headline: post.title,
      description: post.description,
      image: contentAssetUrl(`og/${post.ogImage}`),
      datePublished: isoDateTime(post.publishedAt),
      dateModified: isoDateTime(post.updatedAt),
      keywords: post.keywords.join(", "),
      author: { "@type": "Person", name: author.name, jobTitle: author.role },
      publisher: publisherLd(),
      video: {
        "@type": "VideoObject",
        name: post.cover.alt,
        description: post.cover.alt,
        thumbnailUrl: post.cover.poster,
        contentUrl: post.cover.video,
        uploadDate: isoDateTime(post.publishedAt),
      },
      ...bestListCitation(post),
    },
    breadcrumbLd(crumbsFor(post)),
    faqLd(post.faqs),
    ...datasetLd(post, url),
    ...bestListLd(post, url),
  ]);
}

/** Ranked "best X" posts also list their picks, in rank order. */
function bestListLd(post: BlogPost, url: string): object[] {
  const list = post.category === "Comparisons" ? BEST_LISTS[post.slug] : undefined;
  if (!list) return [];
  return [
    {
      "@type": "ItemList",
      "@id": `${url}#list`,
      name: list.name,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: list.picks.length,
      itemListElement: list.picks.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: { "@type": "SoftwareApplication", name: p.name, url: p.ours ? SITE_URL : p.url, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser" },
      })),
    },
  ];
}

/** The pages a "best X" post's facts came from, for the BlogPosting's `citation`. */
function bestListCitation(post: BlogPost): object {
  const list = post.category === "Comparisons" ? BEST_LISTS[post.slug] : undefined;
  if (!list) return {};
  return {
    citation: bestListSources(list).map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.href.startsWith("/") ? `${SITE_URL}${s.href}` : s.href })),
  };
}

/** Stats posts also describe their figures as a Dataset, with every source as a citation. */
function datasetLd(post: BlogPost, url: string): object[] {
  const data = post.category === "Stats" ? STATS_BY_POST[post.slug] : undefined;
  if (!data) return [];
  return [
    {
      "@type": "Dataset",
      name: post.title,
      description: post.description,
      url,
      creator: publisherLd(),
      isAccessibleForFree: true,
      dateModified: isoDateTime(data.checked),
      keywords: post.keywords,
      variableMeasured: data.stats.map((s) => s.claim),
      citation: data.sources.map((s) => ({ "@type": "CreativeWork", name: s.label, url: s.href })),
    },
  ];
}

/** Sidebar card pointing at the post's tool. */
function ToolAside({ slug }: { slug: string }): React.ReactElement {
  const tool = getTool(slug);
  return (
    <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <span className="flex size-9 items-center justify-center rounded-md border border-cv-border-strong bg-cv-bg-elevated">
        <Wrench className="size-4 text-cv-text-primary" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-4 text-caption text-cv-text-tertiary">Free tool</p>
      <p className="mt-0.5 text-title font-semibold text-cv-text-primary">{tool.name}</p>
      <p className="mt-1 text-body text-cv-text-secondary">{tool.summary}</p>
      <Link
        href={toolPath(slug)}
        className="mt-4 inline-flex items-center gap-1.5 text-label font-semibold text-cv-text-primary underline-offset-4 hover:underline"
      >
        Try it free
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

export default async function BlogPostPage({ params }: Props): Promise<React.ReactElement> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const { default: Body } = (await import(`@/content/blog/${slug}.mdx`)) as { default: React.ComponentType };
  const more = relatedPosts(slug, 3);
  const mode = MODE_PAGE_LINKS.find((l) => l.href === post.modePath);
  const articleId = "article-body";

  return (
    <ContentShell jsonLd={postLd(post)}>
      <article>
        <header className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pb-14 lg:pt-12">
          <HeroBackdrop />
          <div className="cv-animate-fade-up relative mx-auto max-w-[960px] lg:max-w-content">
            <Breadcrumbs crumbs={crumbsFor(post).slice(0, 2)} className="mb-6" />
            <span className="inline-flex rounded-full border border-cv-border-strong bg-cv-bg-surface px-3 py-1 text-caption font-medium text-cv-text-secondary">
              {post.category}
            </span>
            <h1 className="mt-5 max-w-[22ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-[-0.03em] text-cv-text-primary [text-wrap:balance]">
              {post.title}
            </h1>
            <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{post.dek}</p>
            <div className="mt-8">
              <Byline post={post} />
            </div>
          </div>
          <div className="cv-animate-fade-up relative mx-auto mt-10 max-w-[960px] lg:max-w-content" style={{ animationDelay: "0.1s" }}>
            <VideoLoop src={post.cover.video} poster={post.cover.poster} label={post.cover.alt} priority className="rounded-xl border-cv-border-strong" />
          </div>
        </header>

        <div className="px-4 sm:px-6 lg:px-10">
          <div className="mx-auto grid max-w-[960px] grid-cols-1 gap-12 lg:max-w-content lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-16">
            <div className="min-w-0">
              <TableOfContents articleId={articleId} variant="inline" />
              <div id={articleId} className="cv-prose mt-8 max-w-[720px] lg:mt-0">
                <Body />
              </div>
            </div>
            <aside className="hidden lg:block">
              <div className="sticky top-24 flex flex-col gap-8">
                <TableOfContents articleId={articleId} variant="sidebar" />
                {post.tools[0] ? <ToolAside slug={post.tools[0]} /> : null}
              </div>
            </aside>
          </div>
        </div>
      </article>

      <div className="px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-content">
          <div className="max-w-[720px] pt-14">
            <AuthorCard id={post.author} />
          </div>
          <div className="py-16 lg:py-24">
            <FaqList faqs={post.faqs} lead="Short answers to what people ask most." />
          </div>
        </div>
      </div>

      {more.length > 0 ? (
        <section aria-labelledby="more-heading" className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-content">
            <h2 id="more-heading" className="text-section font-semibold text-cv-text-primary">
              Keep reading
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title={post.cta?.title ?? "Skip the editing. Make the video."}
            lead={post.cta?.lead ?? "Paste a story, pick the gameplay and a voice. CreatVid writes, narrates, captions and edits it for you."}
            href={post.cta?.href ?? "/dashboard/create/gameplay"}
          >
            {mode ? (
              <p className="mt-6 text-label text-cv-text-tertiary">
                Or see how it works:{" "}
                <Link href={mode.href} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                  {mode.label}
                </Link>
              </p>
            ) : null}
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}

import { SpotlightLayer } from "../landing/SpotlightLayer";
import { AUTHORS, type AuthorId } from "@/lib/content/authors";
import { formatPostDate, postPath, type BlogPost } from "@/lib/content/blog";
import { cn } from "@/lib/utils";
import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";

/** Monogram avatar (DESIGN.md: initials in mono on bg-deep, gold-muted ring). */
export function AuthorAvatar({ id, size = "md" }: { id: AuthorId; size?: "md" | "lg" }): React.ReactElement {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-cv-gold-muted bg-cv-bg-deep font-mono font-semibold text-cv-text-primary",
        size === "lg" ? "size-14 text-body-lg" : "size-10 text-label",
      )}
      aria-hidden
    >
      {AUTHORS[id].initials}
    </span>
  );
}

/** Byline row: avatar, name/role, date + reading time. */
export function Byline({ post }: { post: BlogPost }): React.ReactElement {
  const a = AUTHORS[post.author];
  const updated = post.updatedAt !== post.publishedAt;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="flex items-center gap-3">
        <AuthorAvatar id={post.author} />
        <div className="leading-tight">
          <p className="text-label font-semibold text-cv-text-primary">{a.name}</p>
          <p className="text-caption text-cv-text-tertiary">{a.role}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-caption text-cv-text-tertiary">
        <span className="h-4 w-px bg-cv-border-strong" aria-hidden />
        <time dateTime={post.updatedAt}>
          {updated ? "Updated " : ""}
          {formatPostDate(updated ? post.updatedAt : post.publishedAt)}
        </time>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-3.5" aria-hidden />
          {post.readingMinutes} min read
        </span>
      </div>
    </div>
  );
}

export function AuthorCard({ id }: { id: AuthorId }): React.ReactElement {
  const a = AUTHORS[id];
  return (
    <section aria-label="About the author" className="flex gap-5 rounded-lg border border-cv-border bg-cv-bg-surface p-6">
      <AuthorAvatar id={id} size="lg" />
      <div className="min-w-0">
        <p className="text-caption text-cv-text-tertiary">Written by</p>
        <p className="mt-0.5 text-title font-semibold text-cv-text-primary">
          {a.name} <span className="font-normal text-cv-text-tertiary">· {a.role}</span>
        </p>
        <p className="mt-2 text-body text-cv-text-secondary">{a.bio}</p>
        <div className="mt-3 flex gap-4">
          {a.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label text-cv-text-secondary underline-offset-4 transition-colors hover:text-cv-text-primary hover:underline"
            >
              {l.label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Card for the blog index and "keep reading". `featured` = wide, two-column. */
export function PostCard({ post, featured = false }: { post: BlogPost; featured?: boolean }): React.ReactElement {
  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface transition-colors duration-slow ease-cv hover:border-cv-border-strong",
        featured && "grid grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]",
      )}
    >
      <SpotlightLayer />
      <div className={cn("relative overflow-hidden bg-cv-bg-card", featured ? "aspect-video md:aspect-auto md:min-h-[340px]" : "aspect-video")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static poster */}
        <img
          src={post.cover.poster}
          alt=""
          loading={featured ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.6s] ease-cv group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
      <div className={cn("relative flex flex-col p-6", featured && "md:p-10")}>
        <div className="flex items-center gap-3 text-caption text-cv-text-tertiary">
          <span className="rounded-full border border-cv-border-strong px-2.5 py-0.5 font-medium text-cv-text-secondary">{post.category}</span>
          <span>{post.readingMinutes} min read</span>
        </div>
        <h3
          className={cn(
            "mt-4 font-display font-bold tracking-tight text-cv-text-primary [text-wrap:balance]",
            featured ? "text-[clamp(1.5rem,1.5vw+1rem,2.25rem)] leading-[1.15]" : "text-xl leading-snug",
          )}
        >
          <Link href={postPath(post.slug)} className="after:absolute after:inset-0 focus-visible:outline-none">
            {post.title}
          </Link>
        </h3>
        <p className="mt-3 text-body text-cv-text-secondary [text-wrap:pretty]">{post.description}</p>
        <div className="mt-auto flex items-center justify-between pt-6 text-caption text-cv-text-tertiary">
          <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
          <span className="inline-flex items-center gap-1 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
            Read
            <ArrowUpRight className="size-4 transition-transform duration-base ease-cv group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}

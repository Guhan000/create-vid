import { FullLogo } from "@/app/components/BrandLogo";
import { postPath, sortedPosts } from "@/lib/content/blog";
import { LIVE_NICHES, nichePath } from "@/lib/content/niches";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { DangBadge, TinyShelfBadge } from "./ListingBadges";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

type FooterLink = { label: string; href: string };
type FooterColumn = { h: string; links: FooterLink[]; /** "See all" link under the list. */ all?: FooterLink };

// Tools and Blog are read from their registries, so new pages show up here
// without touching the footer. Lists are capped to keep the columns even.
const MAX_ITEMS = 4;

const columns: FooterColumn[] = [
  {
    h: "Generators",
    links: [
      { label: "Faceless video", href: "/faceless-videos" },
      { label: "Avatar video", href: "/avatar-videos" },
      { label: "Talking character", href: "/talking-character-videos" },
      { label: "Gameplay video", href: "/gameplay-videos" },
      // newest live niche pages fill the last slots
      ...LIVE_NICHES.slice(-2)
        .reverse()
        .map((n) => ({ label: `${n.name} videos`, href: nichePath(n.slug) })),
    ].slice(0, MAX_ITEMS + 2),
    all: { label: "All generators", href: "/video-generators" },
  },
  {
    h: "Tools",
    links: LIVE_TOOLS.slice(0, MAX_ITEMS).map((t) => ({ label: t.name, href: toolPath(t.slug) })),
    all: { label: "All tools", href: "/tools" },
  },
  {
    h: "Blog",
    links: sortedPosts()
      .slice(0, MAX_ITEMS)
      .map((p) => ({ label: p.shortTitle, href: postPath(p.slug) })),
    all: { label: "All posts", href: "/blog" },
  },
  {
    h: "Resources",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Pricing", href: "/#pricing" },
      { label: "FAQ", href: "/#faq" },
      { label: "Support", href: "mailto:support@creatvid.com" },
    ],
  },
  {
    h: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Data deletion", href: "/data-deletion" },
    ],
  },
];


const LINK =
  "rounded-xs text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

export function LandingFooter(): React.ReactElement {
  return (
    <footer className="border-t border-cv-border pb-8 pt-16" role="contentinfo">
      {/* same container as LandingHeader and the landing sections, so every left edge lines up */}
      <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pb-12 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(5,minmax(0,1fr))] lg:gap-x-8">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 lg:pr-6">
            <Link href="/" className="-ml-1 inline-flex items-center rounded-lg px-1 py-1">
              <FullLogo variant="footer" />
            </Link>
            <p className="mt-3 max-w-[260px] text-label leading-relaxed text-cv-text-secondary">
              Create viral faceless videos in minutes. Script, voice, captions and visuals, ready to post.
            </p>
            {/* directory listing badges (each requires a crawlable link back) */}
            <div className="mt-5 flex flex-col items-start gap-3">
              <TinyShelfBadge />
              <DangBadge />
            </div>
          </div>

          {columns.map((col) => (
            <nav key={col.h} aria-label={col.h}>
              <p className="mb-4 text-label font-semibold text-cv-text-primary">{col.h}</p>
              <ul className="flex flex-col gap-3">
                {col.links.map((lk) => (
                  <li key={lk.href}>
                    <Link href={lk.href} className={LINK}>
                      {lk.label}
                    </Link>
                  </li>
                ))}
                {col.all ? (
                  <li>
                    <Link href={col.all.href} className={cn(LINK, "inline-flex items-center gap-1 font-medium text-cv-text-primary")}>
                      {col.all.label}
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </li>
                ) : null}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-cv-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-caption text-cv-text-tertiary">© {new Date().getFullYear()} CreatVid. All rights reserved.</span>
          <a href="mailto:support@creatvid.com" className="text-caption text-cv-text-tertiary transition-colors hover:text-cv-text-primary">
            support@creatvid.com
          </a>
        </div>
      </div>
    </footer>
  );
}

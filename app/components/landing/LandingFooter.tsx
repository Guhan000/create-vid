import { FullLogo } from "@/app/components/BrandLogo";
import { LIVE_AUDIENCES, audiencePath } from "@/lib/content/audiences";
import { postPath, sortedPosts } from "@/lib/content/blog";
import { liveComparePages } from "@/lib/content/compare";
import { NICHES, nicheLabel, nichePath } from "@/lib/content/niches";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { AFFONSO_PORTAL_URL } from "@/lib/affiliate/program";
import { cn } from "@/lib/utils";
import { DangBadge, TinyShelfBadge } from "./ListingBadges";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

type FooterLink = { label: string; href: string };
type FooterColumn = { h: string; links: FooterLink[]; /** "See all" link under the list. */ all?: FooterLink };

// Niche, platform, comparison, tool and blog pages are read from their
// registries and listed in full, so every new page is linked from the footer
// without touching it. Draft niche pages are included too (they render
// noindex until they go live); draft comparison pages are not, because they
// wait for the user's approval.

const columns: FooterColumn[] = [
  {
    h: "Videos",
    links: [
      { label: "Faceless video", href: "/faceless-videos" },
      { label: "UGC video", href: "/ugc-videos" },
      { label: "3D character video", href: "/3d-character-videos" },
      { label: "Gameplay video", href: "/gameplay-videos" },
      { label: "AI Film", href: "/ai-film" },
      { label: "AI Clip", href: "/ai-clip" },
      ...LIVE_AUDIENCES.map((a) => ({ label: a.shortTitle, href: audiencePath(a.slug) })),
      ...NICHES.map((n) => ({ label: `${nicheLabel(n)} videos`, href: nichePath(n.slug) })),
    ],
    all: { label: "All videos", href: "/videos" },
  },
  {
    h: "Tools",
    links: LIVE_TOOLS.map((t) => ({ label: t.name, href: toolPath(t.slug) })),
    all: { label: "All tools", href: "/tools" },
  },
  {
    h: "Blog",
    links: sortedPosts().map((p) => ({ label: p.shortTitle, href: postPath(p.slug) })),
    all: { label: "All posts", href: "/blog" },
  },
  {
    h: "Compare",
    links: liveComparePages().map((p) => ({ label: p.shortTitle, href: p.path })),
    all: { label: "All comparisons", href: "/compare" },
  },
  {
    h: "Resources",
    links: [
      { label: "Styles and captions", href: "/#styles" },
      { label: "Pricing", href: "/#pricing" },
      { label: "FAQ", href: "/#faq" },
      { label: "Affiliate program", href: AFFONSO_PORTAL_URL },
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
  "rounded-xs text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent pointer-coarse:inline-block pointer-coarse:py-2";

export function LandingFooter(): React.ReactElement {
  return (
    <footer className="border-t border-cv-border pb-8 pt-16" role="contentinfo">
      {/* same container as LandingHeader and the landing sections, so every left edge lines up */}
      <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pb-12 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(6,minmax(0,1fr))] lg:gap-x-8">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 lg:pr-6">
            <Link href="/" className="-ml-1 inline-flex items-center rounded-lg px-1 py-1">
              <FullLogo variant="footer" />
            </Link>
            <p className="mt-3 max-w-[260px] text-label leading-relaxed text-cv-text-secondary">
              Create viral faceless videos in minutes. Script, voice, captions and visuals, ready to post.
            </p>
            {/* directory listing badges (each requires a crawlable link back) */}
            <div className="mt-5 flex flex-wrap items-center gap-3 sm:flex-col sm:items-start">
              <TinyShelfBadge />
              <DangBadge />
            </div>
          </div>

          {columns.map((col) => (
            <nav key={col.h} aria-label={col.h}>
              <p className="mb-4 text-label font-semibold text-cv-text-primary">{col.h}</p>
              <ul className="flex flex-col gap-3 pointer-coarse:gap-1">
                {col.links.map((lk) => (
                  <li key={lk.href}>
                    <Link href={lk.href} className={LINK}>
                      {lk.label}
                    </Link>
                  </li>
                ))}
                {col.all ? (
                  <li>
                    <Link href={col.all.href} className={cn(LINK, "inline-flex items-center gap-1 whitespace-nowrap font-medium text-cv-text-primary pointer-coarse:inline-flex")}>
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
          <a href="mailto:support@creatvid.com" className="text-caption text-cv-text-tertiary transition-colors hover:text-cv-text-primary pointer-coarse:inline-block pointer-coarse:-my-2 pointer-coarse:py-2">
            support@creatvid.com
          </a>
        </div>
      </div>
    </footer>
  );
}

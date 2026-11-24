import { FullLogo } from "@/app/components/BrandLogo";
import { LIVE_AUDIENCES, audiencePath } from "@/lib/content/audiences";
import { postPath, sortedPosts } from "@/lib/content/blog";
import { liveComparePages } from "@/lib/content/compare";
import { NICHES, nicheLabel, nichePath } from "@/lib/content/niches";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { DangBadge, TinyShelfBadge } from "./ListingBadges";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

type FooterLink = { label: string; href: string };
type FooterColumn = { h: string; links: FooterLink[] };
/** A directory row: the heading links to the hub page, the links fill an even grid. */
type FooterSection = { h: string; href: string; links: FooterLink[] };

// Niche, platform, comparison, tool and blog pages are read from their
// registries and listed in full, so every new page is linked from the footer
// without touching it. Draft niche pages are included too (they render
// noindex until they go live); draft comparison pages are not, because they
// wait for the user's approval.

// Top row, beside the brand.
const columns: FooterColumn[] = [
  {
    h: "Product",
    links: [
      { label: "Faceless video", href: "/faceless-videos" },
      { label: "UGC video", href: "/ugc-videos" },
      { label: "3D character video", href: "/3d-character-videos" },
      { label: "Gameplay video", href: "/gameplay-videos" },
      { label: "AI Film", href: "/ai-film" },
      { label: "AI Clip", href: "/ai-clip" },
    ],
  },
  {
    h: "Resources",
    links: [
      { label: "Styles and captions", href: "/#styles" },
      { label: "Pricing", href: "/#pricing" },
      { label: "FAQ", href: "/#faq" },
      { label: "Affiliate program", href: "/affiliates" },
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

// Link grids under the top row; the heading links to the hub page.
const sections: FooterSection[] = [
  {
    h: "Videos",
    href: "/videos",
    links: [
      ...LIVE_AUDIENCES.map((a) => ({ label: a.shortTitle, href: audiencePath(a.slug) })),
      ...NICHES.map((n) => ({ label: `${nicheLabel(n)} videos`, href: nichePath(n.slug) })),
    ],
  },
  { h: "Tools", href: "/tools", links: LIVE_TOOLS.map((t) => ({ label: t.name, href: toolPath(t.slug) })) },
  { h: "Blog", href: "/blog", links: sortedPosts().map((p) => ({ label: p.shortTitle, href: postPath(p.slug) })) },
];

const compare: FooterSection = { h: "Compare", href: "/compare", links: liveComparePages().map((p) => ({ label: p.shortTitle, href: p.path })) };

// One set of tracks for the whole footer (2 → 3 → 5), so every link column
// lines up from the top row down through the Videos, Tools and Blog grids.
const TRACKS = "grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-8";

// One line per link; long labels end in an ellipsis and show in full on hover (title).
const LINK =
  "block truncate rounded-xs text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent pointer-coarse:py-1.5";
const HEADING = "text-label font-semibold leading-5 text-cv-text-primary";
const HEADING_LINK = cn(
  HEADING,
  "group inline-flex items-center gap-1.5 rounded-xs transition-colors hover:text-cv-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
);

function LinkList({ links, className }: { links: FooterLink[]; className?: string }): React.ReactElement {
  return (
    <ul className={cn("grid min-w-0 gap-y-2.5 pointer-coarse:gap-y-0", className)}>
      {links.map((lk) => (
        <li key={lk.href} className="min-w-0">
          <Link href={lk.href} title={lk.label} className={LINK}>
            {lk.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function HeadingLink({ section }: { section: FooterSection }): React.ReactElement {
  return (
    <Link href={section.href} className={HEADING_LINK}>
      {section.h}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function LandingFooter(): React.ReactElement {
  return (
    <footer className="border-t border-cv-border pb-8 pt-12 sm:pt-14" role="contentinfo">
      {/* same container as LandingHeader and the landing sections, so every left edge lines up */}
      <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-10">
        {/* top row: brand | Product | Resources | Legal | Compare */}
        <div className={cn("grid gap-y-8 pb-10", TRACKS)}>
          <div className="col-span-2 min-w-0 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="-ml-1 -mt-1 inline-flex items-center rounded-lg px-1 py-1">
              <FullLogo variant="footer" />
            </Link>
            <p className="mt-3 max-w-[300px] text-label leading-relaxed text-cv-text-secondary">
              Create viral faceless videos in minutes. Script, voice, captions and visuals, ready to post.
            </p>
            {/* directory listing badges (each requires a crawlable link back) */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <TinyShelfBadge />
              <DangBadge />
            </div>
          </div>

          {columns.map((col) => (
            // phones: Product takes the left column, Resources and Legal stack on the right
            <nav key={col.h} aria-label={col.h} className={cn("min-w-0", col.h === "Product" && "max-sm:row-span-2")}>
              <p className={cn(HEADING, "mb-3.5 flex h-5 items-center")}>{col.h}</p>
              <LinkList links={col.links} />
            </nav>
          ))}

          {/* Compare: full width below sm-lg, its own column on desktop */}
          <nav aria-label={compare.h} className="col-span-2 min-w-0 sm:col-span-3 lg:col-span-1">
            <div className="mb-3.5 flex h-5 items-center">
              <HeadingLink section={compare} />
            </div>
            <LinkList links={compare.links} className="grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-1" />
          </nav>
        </div>

        {sections.map((sec) => (
          <nav key={sec.h} aria-label={sec.h} className="border-t border-cv-border py-7">
            <div className="mb-3.5 flex h-5 items-center">
              <HeadingLink section={sec} />
            </div>
            <LinkList links={sec.links} className={TRACKS} />
          </nav>
        ))}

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

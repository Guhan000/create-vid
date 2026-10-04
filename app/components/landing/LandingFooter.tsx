import { FullLogo } from "@/app/components/BrandLogo";
import { RedditIcon, XIcon } from "@/app/components/icons/BrandIcons";
import Link from "next/link";

const columns = [
  {
    h: "Product",
    links: [
      { label: "Faceless video", href: "/faceless-videos" },
      { label: "Avatar video", href: "/avatar-videos" },
      { label: "Talking character", href: "/talking-character-videos" },
      { label: "Gameplay video", href: "/gameplay-videos" },
      { label: "Visual styles", href: "/#styles" },
      { label: "Captions", href: "/#captions" },
      { label: "Scheduling", href: "/#schedule" },
    ],
  },
  {
    h: "Use cases",
    links: [
      { label: "Faceless founders", href: "/#use-cases" },
      { label: "Marketers", href: "/#use-cases" },
      { label: "Brands & agencies", href: "/#use-cases" },
      { label: "Creators", href: "/#use-cases" },
    ],
  },
  {
    h: "Resources",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Pricing", href: "/#pricing" },
      { label: "FAQ", href: "/#faq" },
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
] as const;

const socials = [
  {
    label: "CreatVid on Reddit",
    href: "https://www.reddit.com/r/creatvid/",
    icon: <RedditIcon className="size-9" />,
  },
  {
    label: "CreatVid on X",
    href: "https://x.com/creatvidai",
    // X's official mark: white on black, in a black disc with a hairline edge.
    icon: (
      <span className="flex size-9 items-center justify-center rounded-full border border-cv-border-strong bg-black text-white">
        <XIcon className="size-4" />
      </span>
    ),
  },
] as const;

export function LandingFooter(): React.ReactElement {
  return (
    <footer className="border-t border-cv-border pb-8 pt-14" role="contentinfo">
      {/* same container as LandingHeader (padding inside max-w-6xl) so the edges line up */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pb-10 sm:grid-cols-4 lg:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))] lg:gap-x-10">
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <Link
              href="/"
              className="mb-3.5 inline-flex items-center rounded-lg px-1 py-1"
            >
              <FullLogo variant="footer" />
            </Link>
            <p className="max-w-[220px] text-label leading-relaxed text-cv-text-secondary">
              Create Viral Faceless Videos in minutes.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.h}>
              <div className="mb-4 text-xs font-semibold text-cv-text-primary">
                {col.h}
              </div>
              <ul className="flex flex-col gap-3">
                {col.links.map((lk) => (
                  <li key={lk.label}>
                    <a
                      href={lk.href}
                      className="text-label text-cv-text-secondary transition-colors hover:text-cv-text-primary"
                    >
                      {lk.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-cv-border pt-6">
          <span className="font-mono text-xs text-cv-text-tertiary">
            © {new Date().getFullYear()} CreatVid
          </span>
          <div className="flex items-center gap-3">
            {socials.map((s) => (
              <a
                key={s.href}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                title={s.label}
                className="rounded-full transition-opacity duration-fast hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep"
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

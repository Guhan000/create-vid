import Link from "next/link";

const columns = [
  {
    h: "Product",
    links: [
      { label: "Faceless video", href: "#features" },
      { label: "Avatar video", href: "#features" },
      { label: "Product video", href: "#features" },
      { label: "AI Clips", href: "#features" },
      { label: "Showcase", href: "#showcase" },
    ],
  },
  {
    h: "Use cases",
    links: [
      { label: "Faceless founders", href: "#use-cases" },
      { label: "Marketers", href: "#use-cases" },
      { label: "Brands & agencies", href: "#use-cases" },
      { label: "Creators", href: "#use-cases" },
    ],
  },
  {
    h: "Resources",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "Pricing", href: "#pricing" },
      { label: "FAQ", href: "#faq" },
      { label: "Status", href: "#" },
    ],
  },
  {
    h: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Careers", href: "#" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Data deletion", href: "/data-deletion" },
    ],
  },
] as const;

const socials = ["X / Twitter", "YouTube", "Instagram", "LinkedIn"] as const;

export function LandingFooter(): React.ReactElement {
  return (
    <footer
      className="border-t border-cv-border px-4 pb-8 pt-14 sm:px-6 lg:px-10"
      role="contentinfo"
    >
      <div className="mx-auto grid max-w-[1180px] gap-8 pb-9 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Link href="/" className="mb-3.5 flex items-center gap-2.5">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-cv-accent font-mono text-[11px] font-bold text-cv-accent-ink">
              CV
            </span>
            <span className="font-display text-[15px] font-bold text-cv-text-primary">
              CreatVid
            </span>
          </Link>
          <p className="max-w-[220px] text-[13px] leading-relaxed text-cv-text-secondary">
            Type a topic. Get a video ready to post &mdash; for founders,
            marketers and brand teams.
          </p>
        </div>

        {columns.map((col) => (
          <div key={col.h}>
            <div className="mb-3.5 text-xs font-semibold text-cv-text-primary">
              {col.h}
            </div>
            <ul className="flex flex-col gap-[11px]">
              {col.links.map((lk) => (
                <li key={lk.label}>
                  <a
                    href={lk.href}
                    className="text-[13px] text-cv-text-secondary transition-colors hover:text-cv-text-primary"
                  >
                    {lk.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3.5 border-t border-cv-border pt-[22px]">
        <span className="font-mono text-xs text-cv-text-tertiary">
          © {new Date().getFullYear()} CreatVid, Inc.
        </span>
        <div className="flex flex-wrap gap-5 text-[13px] text-cv-text-secondary">
          {socials.map((s) => (
            <a
              key={s}
              href="#"
              className="transition-colors hover:text-cv-text-primary"
            >
              {s}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

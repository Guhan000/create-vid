import Link from "next/link";

const links = ["Privacy", "Terms", "Careers", "Status", "X / Twitter"];

export function LandingFooter(): React.ReactElement {
  return (
    <footer
      className="flex flex-wrap items-center justify-between gap-5 border-t border-cv-border px-4 py-10 sm:px-6 lg:px-10"
      role="contentinfo"
    >
      <div className="flex items-center gap-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-cv-accent font-mono text-[11px] font-bold text-cv-accent-ink">
            CV
          </span>
          <span className="font-display text-[15px] font-bold text-cv-text-primary">
            CreatVid
          </span>
        </Link>
        <span className="ml-2 font-mono text-xs text-cv-text-tertiary">
          © {new Date().getFullYear()}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-cv-text-secondary">
        {links.map((l) => (
          <a
            key={l}
            href="#"
            className="transition-colors hover:text-cv-text-primary"
          >
            {l}
          </a>
        ))}
      </div>
    </footer>
  );
}

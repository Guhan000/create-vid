import { ExternalLink } from "lucide-react";
import Link from "next/link";

/** "Sources" list at the end of a fact-heavy page. Mirrors the page's `citation` JSON-LD. */
export function SourcesList({
  sources,
  checked,
  headingId = "sources-heading",
}: {
  sources: readonly { label: string; href: string }[];
  /** ISO date the facts were last checked, shown next to the heading. */
  checked?: string;
  headingId?: string;
}): React.ReactElement {
  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-cv-border bg-cv-bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-title font-semibold text-cv-text-primary">
          Sources
        </h2>
        {checked ? (
          <p className="font-mono text-caption text-cv-text-secondary">
            Last verified <time dateTime={checked}>{formatDay(checked)}</time>
          </p>
        ) : null}
      </div>
      <ul className="mt-4 flex flex-col gap-2.5">
        {sources.map((s) => (
          <li key={`${s.href}-${s.label}`} className="text-body text-cv-text-secondary">
            {s.href.startsWith("/") ? (
              <Link href={s.href} className="underline-offset-4 transition-colors hover:text-cv-text-primary hover:underline">
                {s.label}
              </Link>
            ) : (
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-start gap-1.5 underline-offset-4 transition-colors hover:text-cv-text-primary hover:underline"
              >
                {s.label}
                <ExternalLink className="mt-1 size-3.5 shrink-0" aria-hidden />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "2026-10-29" → "Oct 29, 2026" (UTC, so it never shifts a day). */
export function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

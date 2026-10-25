import { EXAMPLE_CHAPTERS, EXAMPLE_DESCRIPTIONS, EXAMPLE_TOPIC, checkChapters, formatStamp, splitAtSearchPreview } from "@/lib/content/descriptions";

// Static snapshot of the generator's example, used as preview art on /tools
// and in blog embeds: the opening as a search result shows it, plus the first
// chapters. Divs, not a list, so blog prose list styles never reach it.

const CHAPTERS = checkChapters(EXAMPLE_CHAPTERS).chapters.slice(0, 3);

export function DescriptionPreview(): React.ReactElement {
  const opening = EXAMPLE_DESCRIPTIONS.long.openings[0].text;
  const { shown, hidden } = splitAtSearchPreview(opening);
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Description for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_TOPIC}</span>
      </div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="self-start rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
          Search phrase opening
        </span>
        <span className="text-body leading-snug text-cv-text-primary">
          {shown}
          {hidden ? <span className="text-cv-text-tertiary">{hidden}</span> : null}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 border-t border-cv-border px-4 py-3.5 font-mono text-caption">
        {CHAPTERS.map((c) => (
          <span key={c.seconds} className="truncate text-cv-text-secondary">
            <span className="text-cv-accent">{formatStamp(c.seconds, false)}</span> {c.label}
          </span>
        ))}
        <span className="mt-1 text-cv-success">Chapters pass YouTube&apos;s rules</span>
      </div>
    </div>
  );
}

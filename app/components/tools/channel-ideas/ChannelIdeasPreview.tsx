import { EXAMPLE_INTERESTS, EXAMPLE_RESULT, FORMAT_BY_ID } from "@/lib/content/channel-ideas";

// Static snapshot of the generator's first example concept, used as preview
// art on /tools. Divs, not a list, so prose list styles never reach it.

export function ChannelIdeasPreview(): React.ReactElement {
  const concept = EXAMPLE_RESULT.concepts[0];
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Ideas for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_INTERESTS}</span>
      </div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="font-display text-title font-bold text-cv-text-primary">{concept.niche}</span>
        <div className="flex flex-wrap gap-1.5">
          {concept.names.map((name) => (
            <span key={name} className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2.5 py-0.5 text-caption font-medium text-cv-text-primary">
              {name}
            </span>
          ))}
        </div>
        <span className="text-caption text-cv-text-tertiary">
          {FORMAT_BY_ID[concept.format].name} · {concept.style} · {concept.voice.split(" - ")[0]}
        </span>
      </div>
      <div className="divide-y divide-cv-border border-t border-cv-border">
        {concept.videos.slice(0, 3).map((v, i) => (
          <div key={v.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2 px-4 py-3">
            <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
            <span className="line-clamp-2 text-body leading-snug text-cv-text-primary">{v.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

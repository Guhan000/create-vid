import { EXAMPLE_SCRIPT, EXAMPLE_SCRIPT_LENGTH, EXAMPLE_SCRIPT_TOPIC, beatTimings } from "@/lib/content/shorts-script";

// Static snapshot of the generator's example script, used as preview art on
// /tools and in blog embeds. Divs, not a list, so blog prose list styles
// never reach it.

export function ScriptPreview(): React.ReactElement {
  const times = beatTimings(EXAMPLE_SCRIPT.beats, EXAMPLE_SCRIPT_LENGTH);
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Script for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_SCRIPT_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {EXAMPLE_SCRIPT.beats.slice(0, 3).map((b, i) => (
          <div key={b.label} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 px-4 py-3.5">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-caption text-cv-text-tertiary">0:{String(times[i].start).padStart(2, "0")}</span>
              <span className="self-start rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
                {b.label}
              </span>
            </div>
            <span className="line-clamp-3 text-body leading-snug text-cv-text-primary">{b.line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

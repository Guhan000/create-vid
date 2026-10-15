import { EXAMPLE_TEXT, NARRATOR_WPM, clock, timeScript } from "@/lib/content/speech-time";

// Static snapshot of the calculator's result for its example script, used as
// preview art on /tools and in blog embeds. Same math as the tool.

export function WordsToMinutesPreview(): React.ReactElement {
  const timing = timeScript(EXAMPLE_TEXT, NARRATOR_WPM);
  const lines = timing.lines.filter((l) => l.words > 0).slice(0, 4);
  return (
    <div className="w-full max-w-[420px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 shadow-lg" aria-hidden>
      <div className="flex justify-between border-b border-dashed border-cv-border-strong pb-3 font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span>Speaking time</span>
        <span>at {NARRATOR_WPM} wpm</span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="font-display text-5xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{clock(timing.seconds)}</div>
        <div className="pb-1 text-right font-mono text-caption text-cv-text-tertiary">{timing.words} spoken words</div>
      </div>
      <div className="mt-4 flex flex-col divide-y divide-cv-border border-t border-dashed border-cv-border-strong">
        {lines.map((l) => (
          <div key={l.start} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 py-2 text-caption">
            <span className="font-mono tabular-nums text-cv-text-tertiary">
              {clock(l.start)}–{clock(l.end)}
            </span>
            <span className="truncate text-cv-text-secondary">{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

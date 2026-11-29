import { EXAMPLE, SEGMENT_FIXES, checkpointsFor, diagnose, formatDuration, formatPct, percentViewed, segmentsFor } from "@/lib/content/retention";

// Static snapshot of the calculator's result for the worked example (an 8:20
// YouTube video), used as preview art on /tools and in blog embeds. Same math
// as the tool.

export function RetentionPreview(): React.ReactElement {
  const checkpoints = checkpointsFor(EXAMPLE.length, 30);
  const values = [...EXAMPLE.curve];
  const leak = diagnose(segmentsFor(EXAMPLE.length, checkpoints, values)).leak;
  const W = 300;
  const H = 90;
  const pts: [number, number][] = [[0, 100], ...checkpoints.map((c, i) => [c.at, values[i]] as [number, number])];
  const d = pts.map(([t, v], i) => `${i ? "L" : "M"}${((t / EXAMPLE.length) * W).toFixed(1)},${(H - (v / 100) * H).toFixed(1)}`).join(" ");
  return (
    <div className="w-full max-w-[400px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 shadow-lg" aria-hidden>
      <div className="flex justify-between border-b border-dashed border-cv-border-strong pb-3 font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">
        <span>Audience retention</span>
        <span>{formatDuration(EXAMPLE.length)} video</span>
      </div>
      <div className="mt-4 text-label text-cv-text-secondary">Average percentage viewed</div>
      <div className="font-display text-5xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatPct(percentViewed(EXAMPLE.avg, EXAMPLE.length))}</div>
      <svg viewBox={`0 -4 ${W} ${H + 8}`} className="mt-4 h-auto w-full">
        <path d={`${d} L${W},${H} L0,${H} Z`} className="fill-cv-accent/10" />
        <path d={d} fill="none" className="stroke-cv-accent" strokeWidth={2} strokeLinejoin="round" />
      </svg>
      {leak ? (
        <div className="mt-3 flex items-baseline gap-2 border-t border-dashed border-cv-border-strong pt-3 text-caption">
          <span className="truncate text-cv-text-secondary">
            Biggest leak · {SEGMENT_FIXES[leak.segment].name.toLowerCase()} {formatDuration(leak.from)}–{formatDuration(leak.to)}
          </span>
          <span className="mb-1 min-w-3 flex-1 border-b border-dotted border-cv-border-strong" />
          <span className="font-mono tabular-nums text-cv-warning">−{Math.round(leak.lost)} pts</span>
        </div>
      ) : null}
    </div>
  );
}

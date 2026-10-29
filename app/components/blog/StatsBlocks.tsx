import { CopyButton } from "../niche/CopyButton";
import { STAT_CHARTS, STAT_SOURCES, getStat, statGroup, type Stat } from "@/lib/content/stats/short-form-video";
import { SITE_URL } from "@/lib/seo/site";
import { cn } from "@/lib/utils";

// MDX blocks for "Short-Form Video Statistics 2026". Registered in
// mdx-components.tsx. Every number comes from lib/content/stats/. Divs instead
// of lists and tables, so .cv-prose list and table styles never reach them.

const POST_URL = `${SITE_URL}/blog/short-form-video-statistics`;
const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

/** Who published the figure: the part of the source label before ":" or " (" ("Pew Research Center"). */
function origin(s: Stat): string {
  return s.source.label.split(":")[0].split(" (")[0].replace(/, prepared remarks$/, "");
}

/** The sentence someone pastes into their own article: claim, original source, date, and a link back. */
function citation(s: Stat): string {
  return `${s.claim} (${origin(s)}, ${s.asOf}; via CreatVid, ${POST_URL}#${s.id})`;
}

function StatCard({ stat, big = false }: { stat: Stat; big?: boolean }): React.ReactElement {
  return (
    <div id={stat.id} className="flex scroll-mt-28 flex-col gap-3 bg-cv-bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <span className={cn("font-display font-bold leading-none tracking-tight text-cv-text-primary tabular-nums", big ? "text-5xl" : "text-4xl")}>{stat.figure}</span>
        <CopyButton text={citation(stat)} label="Copy citation" />
      </div>
      <p className="text-body text-cv-text-primary [text-wrap:pretty]">{stat.claim}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">
        <span className="font-mono">{stat.asOf}</span>
        <span aria-hidden>·</span>
        <a href={stat.source.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-cv-text-secondary hover:underline">
          {origin(stat)}
        </a>
        {stat.estimate ? <span className="rounded-full border border-cv-border px-2 py-px">Estimate</span> : null}
      </div>
    </div>
  );
}

/** A group of stat cards, by group id from STAT_GROUPS, or a hand-picked list of stat ids. */
export function StatGrid({ group, ids, big = false }: { group?: string; ids?: string[]; big?: boolean }): React.ReactElement {
  const stats = ids ? ids.map(getStat) : statGroup(group ?? "").stats;
  return (
    <div className={cn("grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2", stats.length % 3 === 0 && !big && "lg:grid-cols-3")}>
      {stats.map((s) => (
        <StatCard key={s.id} stat={s} big={big} />
      ))}
    </div>
  );
}

/** Horizontal bars from one chart in STAT_CHARTS. */
export function StatBars({ chart }: { chart: keyof typeof STAT_CHARTS }): React.ReactElement {
  const c = STAT_CHARTS[chart];
  const max = Math.max(...c.rows.map((r) => r.value));
  return (
    <figure className="flex flex-col gap-3">
      <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
        <p className={LABEL}>{c.title}</p>
        <div className="mt-5 flex flex-col gap-4" role="list">
          {c.rows.map((r, i) => (
            <div key={r.label} role="listitem" className="grid grid-cols-[112px_minmax(0,1fr)_56px] items-center gap-3 sm:grid-cols-[140px_minmax(0,1fr)_64px]">
              <span className="text-body text-cv-text-secondary">{r.label}</span>
              <span className="h-3 overflow-hidden rounded-full bg-cv-bg-elevated" aria-hidden>
                <span className={cn("block h-full rounded-full", i === 0 ? "bg-cv-accent" : "bg-cv-text-tertiary")} style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="text-right font-mono text-body font-semibold tabular-nums text-cv-text-primary">
                {r.value}
                {c.unit}
              </span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        {c.caption}{" "}
        <a href={c.source.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-cv-text-secondary">
          Source
        </a>
      </figcaption>
    </figure>
  );
}

/** Every source behind the post's figures, in first-use order. */
export function StatSources(): React.ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5 text-body text-cv-text-secondary">
      {STAT_SOURCES.map((s) => (
        <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-cv-text-primary hover:underline">
          {s.label}
        </a>
      ))}
    </div>
  );
}

import {
  CURVE_SHAPES,
  EXAMPLE,
  RETENTION_CHECKED,
  RETENTION_PLATFORMS,
  RETENTION_SOURCES,
  SEGMENT_FIXES,
  SHORT_EXAMPLE,
  checkpointsFor,
  formatDuration,
  type SegmentId,
  type SourceId,
} from "@/lib/content/retention";
import { YPP_CHECKED } from "@/lib/content/ypp";

// MDX blocks for /blog/audience-retention (B36). Registered in mdx-components.tsx.
// All facts come from lib/content/retention.ts, shared with /tools/retention-calculator.

function date(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Each app's retention numbers in one glance: average time, opening metric, where. */
export function RetentionGlance(): React.ReactElement {
  return (
    <figure>
      <ul className="grid gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0 }}>
        {RETENTION_PLATFORMS.map((p) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={p.id} style={{ margin: 0, padding: 0 }}>
            <div className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
              <p className="text-body font-semibold text-cv-text-primary">{p.name}</p>
              <dl className="flex flex-col gap-2 text-caption">
                <div>
                  <dt className="text-cv-text-tertiary">Average time</dt>
                  <dd className="text-cv-text-primary">{p.watchLabel}</dd>
                </div>
                <div>
                  <dt className="text-cv-text-tertiary">Opening</dt>
                  <dd className="text-cv-text-primary">{p.first ? `${p.first.label} (${p.first.window})` : "Not reported"}</dd>
                </div>
                {p.finish ? (
                  <div>
                    <dt className="text-cv-text-tertiary">End</dt>
                    <dd className="text-cv-text-primary">{p.finish.label}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-cv-text-tertiary">Where</dt>
                  <dd className="text-cv-text-secondary">{p.where.join(" › ")}</dd>
                </div>
              </dl>
            </div>
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        Names and definitions from each company&apos;s own pages, checked {date(RETENTION_CHECKED)}. YouTube shows retention as a percentage; TikTok and Instagram give an average watch time in seconds, which you divide by
        the length yourself.
      </figcaption>
    </figure>
  );
}

function ShapeLine({ points }: { points: number[] }): React.ReactElement {
  const W = 240;
  const H = 96;
  const d = points.map((v, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * W).toFixed(1)},${(H - (v / 100) * H).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 -4 ${W} ${H + 8}`} className="h-auto w-full" aria-hidden>
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} className="stroke-cv-border" strokeDasharray="3 5" />
      <path d={`${d} L${W},${H} L0,${H} Z`} className="fill-cv-accent/10" />
      <path d={d} fill="none" className="stroke-cv-accent" strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

/** The six shapes a retention graph takes, what each means and the edit to try. */
export function RetentionShapes(): React.ReactElement {
  return (
    <figure>
      <ol className="grid gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0 }}>
        {CURVE_SHAPES.map((s, i) => (
          <li key={s.id} style={{ margin: 0, padding: 0 }}>
            <div className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-label font-semibold text-cv-text-secondary">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-body font-semibold text-cv-text-primary">{s.name}</span>
              </div>
              <div className="rounded-md border border-cv-border bg-cv-bg-deep px-3 pt-3">
                <ShapeLine points={s.points} />
              </div>
              <p className="text-caption leading-relaxed text-cv-text-secondary">{s.means}</p>
              <p className="text-caption leading-relaxed text-cv-text-primary">
                <span className="font-semibold">Change: </span>
                {s.change}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        Illustrations, not real videos: each line is the share still watching from the first second to the last. The readings are ours; YouTube&apos;s own labels for these moments are Intro, Top moments,
        Spikes and Dips.
      </figcaption>
    </figure>
  );
}

const ORDER: SegmentId[] = ["opening", "setup", "middle", "late", "ending"];

/** Where each part of an 8:20 video and a 45-second Short falls, with the fix for a drop there. */
export function RetentionFixMap(): React.ReactElement {
  const long = checkpointsFor(EXAMPLE.length, 30);
  const short = checkpointsFor(SHORT_EXAMPLE.length, 3);
  const range = (cps: typeof long, i: number): string => `${formatDuration(i ? cps[i - 1].at : 0)}–${cps[i].label}`;
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[680px] text-left text-body">
          <caption className="sr-only">The five parts of a video, when they happen in an 8:20 video and a 45-second Short, and the edit to try when retention drops there</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Part</th>
              <th scope="col" className="px-4 py-3 font-semibold">{formatDuration(EXAMPLE.length)} video</th>
              <th scope="col" className="px-4 py-3 font-semibold">{SHORT_EXAMPLE.length}s Short</th>
              <th scope="col" className="px-4 py-3 font-semibold">A drop here usually means</th>
              <th scope="col" className="px-4 py-3 font-semibold">Try</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
            {ORDER.map((id, i) => (
              <tr key={id}>
                <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">{SEGMENT_FIXES[id].name}</th>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-caption tabular-nums text-cv-text-secondary">{range(long, i)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-caption tabular-nums text-cv-text-secondary">{range(short, i)}</td>
                <td className="px-4 py-3 text-caption text-cv-text-secondary">{SEGMENT_FIXES[id].means}</td>
                <td className="px-4 py-3 text-caption text-cv-text-primary">{SEGMENT_FIXES[id].fix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        The same five parts the retention calculator scores. The opening ends at 0:30 on a long video (YouTube&apos;s Intro) and at 0:03 on short-form, where Instagram measures skips.
      </figcaption>
    </figure>
  );
}

const POST_SOURCES: SourceId[] = ["ytPerformance", "ytMoments", "ytRecs", "igWatch", "metaSkip", "igRetention", "tiktokSignals", "bufferTiktok"];

export function RetentionSources(): React.ReactElement {
  return (
    <div className="not-prose flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <p className="text-body font-semibold text-cv-text-primary">Sources</p>
      <div className="flex flex-col gap-1.5">
        {POST_SOURCES.map((id) => (
          <a
            key={id}
            href={RETENTION_SOURCES[id].href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-caption text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary"
          >
            {RETENTION_SOURCES[id].label}
          </a>
        ))}
      </div>
      <p className="text-caption text-cv-text-tertiary">
        Metric names and definitions read {date(RETENTION_CHECKED)}; Partner Program watch-hour bars {date(YPP_CHECKED)}. TikTok&apos;s help pages don&apos;t load from where we checked, so its metric names come
        through search and its signal quote from its 2020 newsroom post.
      </p>
    </div>
  );
}

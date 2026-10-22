import { DAYS, PLATFORM_BY_ID, POSTING_PLATFORMS, STUDIES, type PostingPlatformId } from "@/lib/content/posting-times";
import { cn } from "@/lib/utils";

// MDX blocks for the "Best time to post" post. Registered in mdx-components.tsx.
// Every number comes from lib/content/posting-times.ts. Divs instead of lists
// and tables, so .cv-prose list and table styles never reach them.

/* ── Where to start, per platform ────────────────────────────────────── */

export function PostingStartTable(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
        {POSTING_PLATFORMS.map((p) => (
          <div key={p.id} className="flex flex-col gap-3 bg-cv-bg-surface p-5">
            <span className="text-caption font-medium text-cv-text-tertiary">{p.name}</span>
            <span className="font-display text-xl font-bold leading-tight tracking-tight text-cv-text-primary">{p.start.label}</span>
            <span className="text-caption leading-relaxed text-cv-text-secondary">{p.start.why}</span>
            <span className="mt-auto border-t border-cv-border pt-3 text-caption leading-relaxed text-cv-text-tertiary">
              <span className={cn("font-mono font-semibold uppercase tracking-[0.06em]", p.findings.length > 1 ? "text-cv-warning" : "text-cv-text-secondary")}>
                {p.findings.length > 1 ? "Disputed · " : "Caveat · "}
              </span>
              {p.conflict}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Your audience&apos;s local time, not yours. The start slot is where the published studies overlap, a place to begin testing rather than a rule.
      </figcaption>
    </figure>
  );
}

/* ── Why Buffer and Sprout disagree ──────────────────────────────────── */

const READS = {
  buffer: "Asks: when does a typical post do best for its size? Small accounts count as much as big ones.",
  sprout: "Asks: when does the most engagement happen in total? Busy hours win, even if every post in them is competing harder.",
} as const;

export function StudyMethods(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
        {(["buffer", "sprout"] as const).map((id) => {
          const s = STUDIES[id];
          return (
            <div key={id} className="flex flex-col gap-4 bg-cv-bg-surface p-5 sm:p-6">
              <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{s.name}</span>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">Counts</span>
                <span className="text-body text-cv-text-secondary">{s.measures}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">Whose accounts</span>
                <span className="text-body text-cv-text-secondary">{s.sample}</span>
              </div>
              <div className="mt-auto rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body text-cv-text-primary">{READS[id]}</div>
            </div>
          );
        })}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Same question, two different measurements. Neither is wrong; they answer different questions, which is why their best days can be opposites.
      </figcaption>
    </figure>
  );
}

/* ── Day by day, study against study ─────────────────────────────────── */

export function DayByDay({ platform }: { platform: PostingPlatformId }): React.ReactElement {
  const p = PLATFORM_BY_ID[platform];
  const cols = p.findings;
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div
          className="grid border-b border-cv-border bg-cv-bg-elevated px-4 py-3 sm:px-5"
          style={{ gridTemplateColumns: `4.5rem repeat(${cols.length}, minmax(0, 1fr))` }}
        >
          <span className="text-caption font-medium text-cv-text-tertiary">Day</span>
          {cols.map((f) => (
            <span key={f.study} className="text-caption font-medium text-cv-text-secondary">
              {STUDIES[f.study].name}
              <span className="block font-normal text-cv-text-tertiary">{f.scope}</span>
            </span>
          ))}
        </div>
        {DAYS.map((d) => {
          const start = p.start.day === d.id;
          return (
            <div
              key={d.id}
              className={cn("grid items-center border-b border-cv-border px-4 py-2.5 last:border-b-0 sm:px-5", start && "bg-cv-accent-wash")}
              style={{ gridTemplateColumns: `4.5rem repeat(${cols.length}, minmax(0, 1fr))` }}
            >
              <span className={cn("font-mono text-label font-semibold", start ? "text-cv-accent" : "text-cv-text-tertiary")}>{d.short}</span>
              {cols.map((f) => {
                const v = f.days[d.id];
                return (
                  <span key={f.study} className={cn("font-mono text-label", v ? "text-cv-text-primary" : "text-cv-text-tertiary")}>
                    {v ?? "Avoid / none listed"}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Each study&apos;s best slot or window for every day, in the audience&apos;s local time.{" "}
        {cols.map((f) => `${STUDIES[f.study].name}: best day ${f.bestDay}; weakest ${f.worstDay}.`).join(" ")}{" "}
        Highlighted: the start slot.
        {cols.some((f) => f.note) ? ` ${cols.flatMap((f) => (f.note ? [`${STUDIES[f.study].name}: ${f.note}`] : [])).join(" ")}` : ""}
      </figcaption>
    </figure>
  );
}

/* ── Where each app shows your own audience's hours ──────────────────── */

const LOOK = [
  {
    app: "YouTube Shorts",
    path: ["YouTube Studio", "Analytics", "Audience", "When your viewers are on YouTube"],
    note: "A heatmap of the last 28 days, darker where more of your viewers were on YouTube. It covers your whole channel, Shorts and long videos together.",
  },
  {
    app: "TikTok",
    path: ["TikTok Studio", "Analytics", "Followers", "Most active times"],
    note: "Needs a creator or business account. Check which time zone the chart is in before you convert it: many creators report it shows UTC.",
  },
  {
    app: "Instagram",
    path: ["Professional dashboard", "Insights", "Total followers", "Most active times"],
    note: "Needs a professional account and enough followers for Instagram to show audience data. Hours and days are separate tabs.",
  },
];

export function WhereToLook(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3">
      {LOOK.map((l) => (
        <div key={l.app} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <span className="text-body font-semibold text-cv-text-primary">{l.app}</span>
          <span className="flex flex-wrap items-center gap-1.5">
            {l.path.map((step, i) => (
              <span key={step} className="flex items-center gap-1.5">
                {i ? <span className="text-cv-text-tertiary" aria-hidden>›</span> : null}
                <span className="rounded-sm border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption text-cv-text-primary">{step}</span>
              </span>
            ))}
          </span>
          <span className="text-caption leading-relaxed text-cv-text-secondary">{l.note}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Two-slot test ───────────────────────────────────────────────────── */

const SLOTS = [
  { key: "A", name: "The study slot", tone: "border-cv-accent/60 bg-cv-accent-wash text-cv-text-primary" },
  { key: "B", name: "Your followers' peak", tone: "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" },
] as const;

export function SlotTest(): React.ReactElement {
  // A, B alternating. A week has seven days, so week 2 starts on B and each
  // slot gets every weekday once over the fortnight.
  const plan = Array.from({ length: 14 }, (_, i) => SLOTS[i % 2]);
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-cv-border px-5 py-3">
          {SLOTS.map((s) => (
            <span key={s.key} className="flex items-center gap-2 text-caption text-cv-text-secondary">
              <span className={`inline-flex size-6 items-center justify-center rounded-sm border font-mono text-caption font-semibold ${s.tone}`}>{s.key}</span>
              {s.name}
            </span>
          ))}
        </div>
        {[0, 1].map((week) => (
          <div key={week} className="border-b border-cv-border px-5 py-4 last:border-b-0">
            <div className="text-caption font-medium text-cv-text-tertiary">Week {week + 1}</div>
            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {DAYS.map((d, i) => {
                const s = plan[week * 7 + i];
                return (
                  <div key={d.id} className={`flex flex-col items-center gap-1 rounded-md border px-1 py-2 ${s.tone}`}>
                    <span className="text-caption text-cv-text-tertiary">{d.short}</span>
                    <span className="font-mono text-label font-semibold">{s.key}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-1 gap-px bg-cv-border sm:grid-cols-3">
          {[
            { when: "Hold still", what: "Same format, length and caption style for all 14 videos. The posting time is the only thing that changes." },
            { when: "Day 16", what: "For each slot, take the median views each video had 48 hours after posting. Median, so one viral video can't decide it." },
            { when: "Decide", what: "A clear gap: keep the winner and test it against a new slot. A small gap: time isn't your problem, so stop testing it." },
          ].map((s) => (
            <div key={s.when} className="bg-cv-bg-deep px-5 py-4">
              <div className="font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">{s.when}</div>
              <div className="mt-1 text-caption leading-relaxed text-cv-text-secondary">{s.what}</div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        One video a day for two weeks, two posting times in rotation. Week 2 starts on the other slot, so each time gets a fair mix of weekdays and weekends.
      </figcaption>
    </figure>
  );
}

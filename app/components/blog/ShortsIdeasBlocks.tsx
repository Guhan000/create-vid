import { IDEA_FORMATS, type IdeaFormatId } from "@/lib/content/video-ideas";

// MDX blocks for the YouTube Shorts ideas post. Registered in mdx-components.tsx.

/** Section id per format: slugify() of that format's H2 in the post. */
const SECTION_IDS: Record<IdeaFormatId, string> = {
  mistake: "beginner-mistake-shorts-ideas",
  myth: "myth-vs-fact-shorts-ideas",
  steps: "quick-how-to-shorts-ideas",
  transformation: "before-and-after-shorts-ideas",
  ranking: "ranking-shorts-ideas",
  versus: "this-vs-that-shorts-ideas",
  story: "real-story-shorts-ideas",
  question: "question-answered-shorts-ideas",
  pov: "pov-shorts-ideas",
  fact: "did-you-know-shorts-ideas",
};

/* ── The ten formats, as a jump list ─────────────────────────────────── */

export function ShortsFormatGrid(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {IDEA_FORMATS.map((f, i) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={f.id} style={{ margin: 0, padding: 0 }}>
            <a
              href={`#${SECTION_IDS[f.id]}`}
              data-plain
              className="flex h-full flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <span className="flex items-baseline gap-3">
                <span className="font-mono text-label font-semibold text-cv-accent">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{f.name}</span>
              </span>
              <span className="text-body text-cv-text-secondary">{f.job}</span>
              <span className="mt-auto border-t border-cv-border pt-2 text-caption text-cv-text-tertiary">
                Views mostly from: {f.surface === "Both" ? "search and the feed" : f.surface === "Search" ? "search" : "the feed"}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Ten formats, five ideas each. Search formats keep getting found for months; feed formats win or lose in the first few seconds. A healthy channel posts both.
      </figcaption>
    </figure>
  );
}

/* ── Two-week format test ────────────────────────────────────────────── */

const TEST_FORMATS = [
  { key: "A", name: "Beginner mistake", tone: "border-cv-accent/60 bg-cv-accent-wash text-cv-text-primary" },
  { key: "B", name: "This vs that", tone: "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" },
  { key: "C", name: "POV moment", tone: "border-cv-border bg-cv-bg-deep text-cv-text-secondary" },
] as const;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function FormatTest(): React.ReactElement {
  // A, B, C rotation, so each format gets 4 or 5 posts on different weekdays.
  const plan = Array.from({ length: 14 }, (_, i) => TEST_FORMATS[i % TEST_FORMATS.length]);
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-cv-border px-5 py-3">
          {TEST_FORMATS.map((f) => (
            <span key={f.key} className="flex items-center gap-2 text-caption text-cv-text-secondary">
              <span className={`inline-flex size-6 items-center justify-center rounded-sm border font-mono text-caption font-semibold ${f.tone}`}>{f.key}</span>
              {f.name}
            </span>
          ))}
        </div>
        {[0, 1].map((week) => (
          <div key={week} className="border-b border-cv-border px-5 py-4 last:border-b-0">
            <div className="text-caption font-medium text-cv-text-tertiary">Week {week + 1}</div>
            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {DAYS.map((d, i) => {
                const f = plan[week * 7 + i];
                return (
                  <div key={d} className={`flex flex-col items-center gap-1 rounded-md border px-1 py-2 ${f.tone}`}>
                    <span className="text-caption text-cv-text-tertiary">{d}</span>
                    <span className="font-mono text-label font-semibold">{f.key}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-1 gap-px bg-cv-border sm:grid-cols-3">
          {[
            { when: "Day 15", what: "Open YouTube Studio's Shorts analytics. For each format, average the share of viewers who stayed to watch rather than swiped away." },
            { when: "Keep", what: "The format with the best stayed-to-watch share becomes half of next fortnight's posts." },
            { when: "Swap", what: "Drop the weakest format and bring in a new one from the list. Keep testing one slot at a time." },
          ].map((s) => (
            <div key={s.when} className="bg-cv-bg-deep px-5 py-4">
              <div className="font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">{s.when}</div>
              <div className="mt-1 text-caption leading-relaxed text-cv-text-secondary">{s.what}</div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        One Short a day for two weeks, three formats in rotation, so no format always lands on your best or worst weekday. Same niche, same voice and caption style throughout, so the format is the only thing that changes.
      </figcaption>
    </figure>
  );
}

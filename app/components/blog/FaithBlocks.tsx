import { NARRATOR_WPM, PACES, TIMED_TEXTS, clock, secondsFor } from "@/lib/content/speech-time";

// MDX blocks for the Christian channel ideas post. Registered in mdx-components.tsx.

/* ── The four questions a faith channel can answer ───────────────────── */

const QUESTIONS: { n: string; ask: string; search: string; formats: string }[] = [
  { n: "01", ask: "What happened?", search: "\"story of Gideon\", \"who wrote Amazing Grace\"", formats: "Bible stories, hymn stories, church history, biographies" },
  { n: "02", ask: "What does it mean?", search: "\"Philippians 4:13 meaning\", \"why four Gospels\"", formats: "Verse in context, phrases from the Bible, the Bible's world, honest questions" },
  { n: "03", ask: "How do I live it today?", search: "\"prayer for sleep\", \"what the Bible says about worry\"", formats: "Readings, guided prayers, verse memory, one-feeling devotionals" },
  { n: "04", ask: "Can my family use it?", search: "\"bible stories for kids\", \"bible trivia questions\"", formats: "Kids' stories, trivia" },
];

export function FourQuestions(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {QUESTIONS.map((q) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={q.n} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5" style={{ margin: 0 }}>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-label font-semibold text-cv-accent">{q.n}</span>
              <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{q.ask}</span>
            </div>
            <div className="text-caption leading-relaxed text-cv-text-tertiary">
              <span className="font-medium text-cv-text-secondary">People search: </span>
              {q.search}
            </div>
            <div className="mt-auto border-t border-cv-border pt-3 text-caption leading-relaxed text-cv-text-secondary">{q.formats}</div>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">Every idea in this post answers one of four questions. A channel that sticks to one or two of them is easier to name, describe and follow.</figcaption>
    </figure>
  );
}

/* ── How long well-known passages take to read aloud ─────────────────── */

const CALM = PACES[0];
const MARKS = [15, 30, 60];
const SCALE = 66; // seconds across the full bar

export function PassageTimes(): React.ReactElement {
  const rows = TIMED_TEXTS.filter((t) => t.name.includes("KJV"));
  return (
    <figure className="flex flex-col gap-3">
      <div className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6">
        <div role="table" aria-label={`Reading time for well-known passages, calm (${CALM.wpm} words a minute) and narrated (${NARRATOR_WPM})`}>
          <div role="row" className="hidden grid-cols-[minmax(0,14rem)_minmax(0,1fr)_6.5rem] gap-4 pb-3 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary sm:grid">
            <span role="columnheader">Passage (KJV)</span>
            <span role="columnheader">Read aloud</span>
            <span role="columnheader" className="text-right">
              Calm · Narrator
            </span>
          </div>
          {rows.map((r) => {
            const calm = secondsFor(r.words, CALM.wpm);
            const narrated = secondsFor(r.words, NARRATOR_WPM);
            return (
              <div role="row" key={r.name} className="grid grid-cols-1 gap-2 border-t border-cv-border py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_6.5rem] sm:items-center sm:gap-4">
                <span role="rowheader" className="text-body font-medium text-cv-text-primary">
                  {r.name.replace(" (KJV)", "")}
                  <span className="block font-mono text-caption font-normal text-cv-text-tertiary">{r.words} words</span>
                </span>
                <span role="cell" className="relative block h-4" aria-hidden>
                  <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-cv-bg-deep" />
                  <span className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-cv-accent/30" style={{ width: `${(calm / SCALE) * 100}%` }} />
                  <span className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-cv-accent" style={{ width: `${(narrated / SCALE) * 100}%` }} />
                  {MARKS.map((m) => (
                    <span key={m} className="absolute top-0 h-4 w-px bg-cv-border-strong" style={{ left: `${(m / SCALE) * 100}%` }} />
                  ))}
                </span>
                <span role="cell" className="font-mono text-body tabular-nums text-cv-text-secondary sm:text-right">
                  {clock(calm)} · <span className="text-cv-text-primary">{clock(narrated)}</span>
                </span>
              </div>
            );
          })}
          <div className="hidden grid-cols-[minmax(0,14rem)_minmax(0,1fr)_6.5rem] gap-4 pt-1 sm:grid" aria-hidden>
            <span />
            <span className="relative block h-4 font-mono text-caption text-cv-text-tertiary">
              {MARKS.map((m) => (
                <span key={m} className="absolute -translate-x-1/2" style={{ left: `${(m / SCALE) * 100}%` }}>
                  {m}s
                </span>
              ))}
            </span>
            <span />
          </div>
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Bright bar: a narrator at {NARRATOR_WPM} words a minute. Pale bar: a calm reading at {CALM.wpm}. Ticks mark 15, 30 and 60 seconds. Word counts are from the King James Version.
      </figcaption>
    </figure>
  );
}

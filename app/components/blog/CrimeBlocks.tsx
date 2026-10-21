import { cn } from "@/lib/utils";

// MDX blocks for the true crime channel guide. Registered in mdx-components.tsx.

/* ── Five questions to ask of a case, applied to three real ones ─────── */

type Mark = "ok" | "care" | "stop";

const MARK: Record<Mark, { label: string; tone: string; text: string }> = {
  ok: { label: "Clear", tone: "border-cv-success/30 bg-cv-success/10 text-cv-success", text: "text-cv-success" },
  care: { label: "Care", tone: "border-cv-warning/30 bg-cv-warning/10 text-cv-warning", text: "text-cv-warning" },
  stop: { label: "Risk", tone: "border-cv-danger/30 bg-cv-danger/10 text-cv-danger", text: "text-cv-danger" },
};

const QUESTIONS = [
  "Is the record closed?",
  "Did anyone die or get badly hurt?",
  "Are the people in it alive and private?",
  "Is a court case still running?",
  "Can you show it without a face?",
];

const CASES: { name: string; when: string; marks: Mark[]; verdict: string; tone: Mark }[] = [
  { name: "Brink's robbery, Boston", when: "1950", marks: ["ok", "ok", "ok", "ok", "ok"], verdict: "Start here", tone: "ok" },
  { name: "Lindbergh kidnapping", when: "1932", marks: ["care", "stop", "care", "ok", "ok"], verdict: "Later, with care", tone: "care" },
  { name: "A local murder, charged last year", when: "Recent", marks: ["stop", "stop", "stop", "stop", "care"], verdict: "Leave it", tone: "stop" },
];

export function CaseTest(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-xl border border-cv-border">
        <table className="w-full min-w-[560px] border-collapse text-left" style={{ margin: 0 }}>
          <thead>
            <tr className="bg-cv-bg-elevated">
              <th scope="col" className="p-3 text-caption font-semibold text-cv-text-tertiary sm:p-4">Question</th>
              {CASES.map((c) => (
                <th key={c.name} scope="col" className="p-3 align-bottom sm:p-4">
                  <span className="block text-label font-semibold text-cv-text-primary">{c.name}</span>
                  <span className="block font-mono text-caption font-normal text-cv-text-tertiary">{c.when}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border">
            {QUESTIONS.map((q, qi) => (
              <tr key={q} className="bg-cv-bg-surface">
                <th scope="row" className="p-3 text-body font-medium text-cv-text-secondary sm:p-4">{q}</th>
                {CASES.map((c) => {
                  const m = MARK[c.marks[qi]];
                  return (
                    <td key={c.name} className="p-3 sm:p-4">
                      <span className={cn("inline-block rounded-full border px-2.5 py-0.5 text-caption font-semibold", m.tone)}>{m.label}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="bg-cv-bg-deep">
              <th scope="row" className="p-3 text-label font-semibold text-cv-text-primary sm:p-4">Verdict</th>
              {CASES.map((c) => (
                <td key={c.name} className={cn("p-3 text-label font-semibold sm:p-4", MARK[c.tone].text)}>
                  {c.verdict}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        The same five questions, asked of three cases. One clean case beats three risky ones while a channel is new.
      </figcaption>
    </figure>
  );
}

/* ── Where facts should come from, most to least trustworthy ─────────── */

const RUNGS: { tier: string; use: string; where: string }[] = [
  {
    tier: "Court records and official reports",
    use: "Names, charges, verdicts, dates. The only safe source for who did what.",
    where: "PACER (US federal courts), state court portals, the FBI Vault, Old Bailey Online (London, 1674 to 1913)",
  },
  {
    tier: "Reporting from the time",
    use: "What happened day by day, and what people believed then.",
    where: "Chronicling America (Library of Congress), newspaper archives, local papers' own archives",
  },
  {
    tier: "Books and long-form by named reporters",
    use: "Context, interviews and the shape of the story. Check their sources.",
    where: "Library catalogs, the bibliographies of the better books",
  },
  {
    tier: "Encyclopedias and Wikipedia",
    use: "A map of the case. Follow the footnotes; don't cite the page itself.",
    where: "The reference list at the bottom of each article",
  },
  {
    tier: "Podcasts, YouTube, Reddit, AI scripts",
    use: "Leads only. Every fact from here needs one of the rungs above.",
    where: "Anywhere. That's the problem.",
  },
];

export function SourceLadder(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {RUNGS.map((r, i) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li
            key={r.tier}
            className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-5"
            style={{ margin: 0 }}
          >
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-full border font-mono text-label font-bold",
                i === 0 ? "border-cv-accent bg-cv-accent text-cv-accent-ink" : i === RUNGS.length - 1 ? "border-cv-danger/30 bg-cv-danger/10 text-cv-danger" : "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary",
              )}
            >
              {i + 1}
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-cv-text-primary">{r.tier}</div>
              <div className="mt-1 text-caption leading-relaxed text-cv-text-secondary">{r.use}</div>
            </div>
            <div className="col-start-2 min-w-0 text-caption leading-relaxed text-cv-text-tertiary sm:col-start-3">
              <span className="font-medium text-cv-text-secondary">Where: </span>
              {r.where}
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Work down the ladder for leads, then back up it for proof. A fact that only exists on rung 5 doesn&apos;t go in the script.
      </figcaption>
    </figure>
  );
}

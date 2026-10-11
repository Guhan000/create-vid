import { AI_SETUPS, POLICY_SECTIONS, VERDICT_LABEL, type Verdict } from "@/lib/content/ai-monetization";
import { cn } from "@/lib/utils";

// MDX blocks for the AI-monetization post. Registered in mdx-components.tsx.
// The policy wording lives in lib/content/ai-monetization.ts.

/* ── The four policy sections that decide AI channels ────────────────── */

export function PolicyMap(): React.ReactElement {
  return (
    <ol className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-cv-border bg-cv-border sm:grid-cols-2" style={{ listStyle: "none", padding: 0 }}>
      {POLICY_SECTIONS.map((s, i) => (
        // inline reset: .cv-prose li padding would otherwise win over utilities
        <li key={s.id} className="flex flex-col gap-3 bg-cv-bg-surface p-5 sm:p-6" style={{ margin: 0 }}>
          <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
          <div className="font-display text-title font-bold leading-snug text-cv-text-primary">{s.name}</div>
          <div className="text-body text-cv-text-secondary">{s.plain}</div>
          <blockquote className="m-0 border-l-2 border-cv-gold-muted pl-3 text-caption italic leading-relaxed text-cv-text-tertiary">
            &ldquo;{s.quote}&rdquo;
          </blockquote>
          <div className="mt-auto pt-1 text-caption leading-relaxed text-cv-text-secondary">
            <span className="font-semibold text-cv-text-primary">For AI channels: </span>
            {s.forAi}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ── Common AI setups and how they fare ──────────────────────────────── */

const TONE: Record<Verdict, string> = {
  earns: "border-cv-success/30 bg-cv-success/10 text-cv-success",
  label: "border-cv-info/30 bg-cv-info/10 text-cv-info",
  risky: "border-cv-warning/30 bg-cv-warning/10 text-cv-warning",
  no: "border-cv-danger/30 bg-cv-danger/10 text-cv-danger",
};

export function AiVerdicts(): React.ReactElement {
  return (
    <div className="overflow-hidden rounded-xl border border-cv-border">
      <ul className="divide-y divide-cv-border" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {AI_SETUPS.map((s) => (
          <li key={s.setup} className="grid grid-cols-1 gap-2 bg-cv-bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:gap-4 sm:p-5" style={{ margin: 0 }}>
            <div className="min-w-0">
              <div className="font-semibold text-cv-text-primary">{s.setup}</div>
              <div className="mt-1 text-caption leading-relaxed text-cv-text-secondary">{s.why}</div>
            </div>
            <span className={cn("self-start justify-self-start rounded-full border px-2.5 py-1 text-caption font-semibold sm:justify-self-end", TONE[s.verdict])}>
              {VERDICT_LABEL[s.verdict]}
            </span>
          </li>
        ))}
      </ul>
      <div className="border-t border-cv-border bg-cv-bg-deep px-4 py-3 text-caption text-cv-text-tertiary sm:px-5">
        Our reading of YouTube&apos;s published policies, not a ruling. YouTube&apos;s reviewers make the call, channel by channel.
      </div>
    </div>
  );
}

/* ── The six-in-a-row test ───────────────────────────────────────────── */

const TEMPLATED = [
  "5 facts about sharks",
  "5 facts about owls",
  "5 facts about bees",
  "5 facts about wolves",
  "5 facts about crows",
  "5 facts about bats",
];

const VARIED = [
  "Why sharks are older than trees",
  "Owls can't move their eyes, so they turn their heads",
  "What a bee sees when it looks at you",
  "Wolves don't howl at the moon",
  "Crows remember faces. Here's proof.",
  "Bats aren't blind. Most see just fine.",
];

function Row({ label, verdict, titles, same }: { label: string; verdict: string; titles: string[]; same: boolean }): React.ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-label font-semibold text-cv-text-primary">{label}</span>
        <span className={cn("rounded-full border px-2.5 py-0.5 text-caption font-semibold", same ? TONE.no : TONE.earns)}>{verdict}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {titles.map((t, i) => (
          <div key={t} className="flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-md border border-cv-border bg-cv-bg-deep">
            <div
              className={cn("flex-1", same ? "bg-cv-bg-elevated" : ["bg-cv-mode-faceless", "bg-cv-mode-avatar", "bg-cv-mode-gameplay", "bg-cv-mode-talking-character"][i % 4])}
              aria-hidden
            />
            <div className="p-1.5 text-caption leading-tight text-cv-text-primary">{t}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Two channels' last six uploads, side by side: one template vs six ideas. */
export function UploadsTest(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-6 rounded-xl border border-cv-border bg-cv-bg-surface p-4 sm:p-6">
      <Row label="Channel A: one template" verdict="Feels interchangeable" titles={TEMPLATED} same />
      <Row label="Channel B: six different ideas" verdict="Each video stands alone" titles={VARIED} same={false} />
      <figcaption className="text-caption text-cv-text-tertiary">
        Both channels post animal facts with AI visuals. Watch six of Channel A in a row and you&apos;ve seen one video six times. That&apos;s the pattern YouTube&apos;s reviewers look for.
      </figcaption>
    </figure>
  );
}

import { AUTOMATION_CHECKED, AUTOMATION_SOURCES, MODELS, POLICY_CHECKED, RED_FLAGS, STEPS, VERDICT_LABEL, YPP_CHECKED, type AutomationStep } from "@/lib/content/youtube-automation";
import { cn } from "@/lib/utils";

// MDX blocks for /blog/youtube-automation (B48). Registered in mdx-components.tsx.
// All facts come from lib/content/youtube-automation.ts.

function date(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The four ways people run an "automation" channel, side by side. */
export function AutomationModels(): React.ReactElement {
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[720px] text-left text-body">
          <caption className="sr-only">Four YouTube automation models: how each works, what you pay for, how much control you keep and the biggest risk</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Model</th>
              <th scope="col" className="px-4 py-3 font-semibold">How it works</th>
              <th scope="col" className="px-4 py-3 font-semibold">You pay for</th>
              <th scope="col" className="px-4 py-3 font-semibold">Control</th>
              <th scope="col" className="px-4 py-3 font-semibold">Biggest risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
            {MODELS.map((m) => (
              <tr key={m.name}>
                <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">{m.name}</th>
                <td className="px-4 py-3 text-cv-text-secondary">{m.how}</td>
                <td className="px-4 py-3 text-cv-text-primary">{m.payFor}</td>
                <td className="px-4 py-3 text-cv-text-secondary">{m.control}</td>
                <td className="px-4 py-3 text-cv-text-primary">{m.risk}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        &ldquo;YouTube automation&rdquo; covers four different businesses. The first three are ways to make videos; the fourth is a way to be sold one.
      </figcaption>
    </figure>
  );
}

const VERDICT_STYLE: Record<AutomationStep["verdict"], string> = {
  automate: "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary",
  assist: "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary",
  you: "border-cv-border bg-cv-bg-deep text-cv-text-secondary",
};

/** One video's ten steps, each marked automate / AI assists / keep it yours. */
export function AutomationMap(): React.ReactElement {
  return (
    <figure>
      <ol className="grid gap-2 sm:grid-cols-2" style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map((s, i) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={s.step} style={{ margin: 0, padding: 0 }}>
            <div className="flex h-full gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
              <span className="w-6 shrink-0 pt-0.5 font-mono text-label font-semibold text-cv-text-secondary">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold text-cv-text-primary">{s.step}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-caption font-medium", VERDICT_STYLE[s.verdict])}>{VERDICT_LABEL[s.verdict]}</span>
                </div>
                <div className="mt-1 text-caption leading-relaxed text-cv-text-secondary">{s.note}</div>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        Ten steps of one video. Tools can take over the production in the middle; the decisions at the start and the check at the end are what make a channel worth paying.
      </figcaption>
    </figure>
  );
}

/** Income pitches and what to check before paying, from the FTC's cases. */
export function AutomationRedFlags(): React.ReactElement {
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[600px] text-left text-body">
          <caption className="sr-only">YouTube automation sales pitches and what to check before paying</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">The pitch</th>
              <th scope="col" className="px-4 py-3 font-semibold">What to check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
            {RED_FLAGS.map((r) => (
              <tr key={r.pitch}>
                <th scope="row" className="w-[36%] px-4 py-3 font-semibold text-cv-text-primary">{r.pitch}</th>
                <td className="px-4 py-3 text-cv-text-secondary">{r.check}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        Pitches modeled on the claims in the FTC&apos;s September 2024 Operation AI Comply cases, read on the FTC&apos;s release {date(AUTOMATION_CHECKED)}.
      </figcaption>
    </figure>
  );
}

export function AutomationSources(): React.ReactElement {
  return (
    <div className="not-prose flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <p className="text-body font-semibold text-cv-text-primary">Sources</p>
      <div className="flex flex-col gap-1.5">
        {AUTOMATION_SOURCES.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-caption text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
            {s.label}
          </a>
        ))}
      </div>
      <p className="text-caption text-cv-text-tertiary">
        FTC cases and YouTube scheduling read {date(AUTOMATION_CHECKED)}; YouTube monetization and AI-disclosure policies {date(POLICY_CHECKED)}; Partner Program thresholds {date(YPP_CHECKED)}. Each source above is the page to re-check.
      </p>
    </div>
  );
}

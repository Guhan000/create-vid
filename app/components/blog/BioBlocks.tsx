import { BIO_STYLE_BY_ID } from "@/lib/content/bios";
import { BIO_FORMULA, BIO_IDEA_GROUPS, BIO_LIMIT, BIO_REWRITES, PROFILE_PARTS } from "@/lib/content/instagram-bios";
import { cn } from "@/lib/utils";

// MDX blocks for "Instagram Bio Ideas: 50 Examples by Account Type".
// Registered in mdx-components.tsx. Every example and profile fact comes from
// lib/content/instagram-bios.ts. Divs instead of lists and tables, so .cv-prose
// list and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

function Marker({ n }: { n: number }): React.ReactElement {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cv-accent font-mono text-caption font-bold leading-none text-cv-accent-ink" aria-hidden>
      {n}
    </span>
  );
}

/* ── The profile header, labelled ────────────────────────────────────── */

export function ProfileAnatomy(): React.ReactElement {
  const n = (id: string) => PROFILE_PARTS.findIndex((p) => p.id === id) + 1;
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Mock profile */}
        <div className="flex items-center justify-center bg-cv-bg-elevated p-5 sm:p-8" aria-hidden>
          <div className="flex w-full max-w-[320px] flex-col gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-deep p-4">
            <div className="flex items-center gap-2 text-body font-semibold text-cv-text-primary">
              <Marker n={n("username")} />
              trainsandtoddlers
            </div>
            <div className="flex items-center gap-4">
              <span className="size-14 shrink-0 rounded-full border border-cv-border-strong bg-cv-bg-surface" />
              <span className="flex flex-1 justify-around text-center text-caption text-cv-text-tertiary">
                <span>posts</span>
                <span>followers</span>
                <span>following</span>
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="flex items-center gap-2 text-body font-semibold text-cv-text-primary">
                <Marker n={n("name")} />
                Hana · Family train travel
              </span>
              <span className="flex items-center gap-2 text-caption text-cv-text-tertiary">
                <Marker n={n("category")} />
                Travel company
              </span>
              <span className="flex gap-2 text-caption leading-snug text-cv-text-primary">
                <Marker n={n("bio")} />
                <span>{BIO_FORMULA.example}</span>
              </span>
              <span className="flex items-center gap-2 text-caption font-medium text-cv-info">
                <Marker n={n("links")} />
                example.com/route-planner and 2 more
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Marker n={n("buttons")} />
              <span className="flex flex-1 gap-1.5">
                {["Follow", "Message", "Email"].map((b) => (
                  <span key={b} className="flex-1 rounded-sm bg-cv-bg-elevated py-1 text-center text-caption font-medium text-cv-text-secondary">
                    {b}
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>

        {/* Key */}
        <div className="flex flex-col divide-y divide-cv-border bg-cv-bg-surface">
          {PROFILE_PARTS.map((p, i) => (
            <div key={p.id} className="flex gap-3 px-5 py-3.5">
              <Marker n={i + 1} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold text-cv-text-primary">{p.name}</span>
                  <span className="font-mono text-caption text-cv-text-tertiary">{p.limit}</span>
                </div>
                <span className="text-caption leading-relaxed text-cv-text-secondary">{p.does}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        An Instagram profile header, top to bottom. Only the bio has a 150-character limit; the other fields have their own.
      </figcaption>
    </figure>
  );
}

/* ── One bio, split into its parts ───────────────────────────────────── */

const PART_TONE = ["border-cv-accent/60 bg-cv-accent/10", "border-cv-info/50 bg-cv-info/10", "border-cv-success/50 bg-cv-success/10"];
const PART_TEXT = ["text-cv-accent", "text-cv-info", "text-cv-success"];

export function BioFormula(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="border-b border-cv-border bg-cv-bg-elevated px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <span className={LABEL}>The bio</span>
            <span className="font-mono text-caption text-cv-text-tertiary">
              {BIO_FORMULA.example.length}/{BIO_LIMIT}
            </span>
          </div>
          <p className="mt-2 text-body-lg leading-relaxed text-cv-text-primary">
            {BIO_FORMULA.parts.map((p, i) => (
              <span key={p.id} className={cn("border-b-2 px-0.5", PART_TONE[i])}>
                {p.text}
              </span>
            )).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " ", el] : [el]), [])}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-px bg-cv-border sm:grid-cols-3">
          {BIO_FORMULA.parts.map((p, i) => (
            <div key={p.id} className="flex flex-col gap-1.5 bg-cv-bg-surface px-5 py-4">
              <span className={cn("font-mono text-caption font-semibold uppercase tracking-[0.06em]", PART_TEXT[i])}>{p.label}</span>
              <span className="text-body leading-relaxed text-cv-text-secondary">{p.why}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">{BIO_FORMULA.missing}</figcaption>
    </figure>
  );
}

/* ── Bio ideas, one group per H3 ─────────────────────────────────────── */

export function BioIdeas({ group }: { group: string }): React.ReactElement | null {
  const g = BIO_IDEA_GROUPS.find((x) => x.id === group);
  if (!g) return null;
  const start = BIO_IDEA_GROUPS.slice(0, BIO_IDEA_GROUPS.indexOf(g)).reduce((n, x) => n + x.bios.length, 0);
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="divide-y divide-cv-border">
          {g.bios.map((b, i) => (
            <div key={b.text} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 px-5 py-4">
              <span className="pt-0.5 font-mono text-caption text-cv-text-tertiary">{String(start + i + 1).padStart(2, "0")}</span>
              <div className="flex min-w-0 flex-col gap-2">
                <span className="whitespace-pre-line break-words text-body-lg leading-snug text-cv-text-primary">{b.text}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
                    {BIO_STYLE_BY_ID[b.style].name}
                  </span>
                  <span className={cn("font-mono text-caption", b.text.length > BIO_LIMIT ? "text-cv-danger" : "text-cv-text-tertiary")}>
                    {b.text.length}/{BIO_LIMIT}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">{g.tip}</figcaption>
    </figure>
  );
}

/* ── Before and after ────────────────────────────────────────────────── */

export function BioRewrites(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border">
        {BIO_REWRITES.map((r, i) => (
          <div key={r.after} className="grid grid-cols-1 gap-px bg-cv-border md:grid-cols-2">
            <div className="flex flex-col gap-2 bg-cv-bg-deep px-5 py-4">
              <span className={cn(LABEL, "text-cv-danger")}>Before {String(i + 1).padStart(2, "0")}</span>
              <span className="text-body leading-snug text-cv-text-tertiary">{r.before}</span>
            </div>
            <div className="flex flex-col gap-2 bg-cv-bg-surface px-5 py-4">
              <span className={cn(LABEL, "text-cv-success")}>After</span>
              <span className="text-body leading-snug text-cv-text-primary">{r.after}</span>
              <span className="text-caption leading-relaxed text-cv-text-secondary">{r.fix}</span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">Five bios we wrote to show common problems, rewritten. Each &ldquo;after&rdquo; is under 110 characters.</figcaption>
    </figure>
  );
}

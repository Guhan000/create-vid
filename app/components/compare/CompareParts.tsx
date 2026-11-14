import { Reveal } from "../landing/Reveal";
import { H2, LEAD } from "../seo/section-head";
import type { Edge } from "@/lib/content/compare";
import { cn } from "@/lib/utils";
import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";

// Building blocks for the comparison pages (/compare/..., /alternatives/...).
// Server components; every word of copy comes from lib/content/compare/.

/* ── Quotable summary under the hero ─────────────────────────────────── */

export function Takeaways({ items, title = "The short version" }: { items: string[]; title?: string }): React.ReactElement {
  return (
    <section aria-label="Key takeaways" className="rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
      <h2 className="text-title font-semibold text-cv-text-primary">{title}</h2>
      <ul className="mt-5 flex flex-col gap-4">
        {items.map((t) => (
          <li key={t} className="flex gap-3 text-body-lg text-cv-text-primary [text-wrap:pretty]">
            <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated">
              <Check className="size-3" strokeWidth={2.5} aria-hidden />
            </span>
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Side-by-side table ──────────────────────────────────────────────── */

const EDGE_LABEL: Record<Edge, string> = {
  creatvid: "CreatVid",
  them: "",
  tie: "Even",
  depends: "Depends",
};

function EdgeBadge({ edge, them }: { edge: Edge; them: string }): React.ReactElement {
  const label = edge === "them" ? them : EDGE_LABEL[edge];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-caption font-semibold",
        edge === "creatvid"
          ? "border-cv-gold-muted bg-cv-accent-wash text-cv-accent"
          : edge === "them"
            ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary"
            : "border-cv-border-strong text-cv-text-secondary",
      )}
    >
      {edge === "creatvid" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
      {label}
    </span>
  );
}

/** "CreatVid wins 9 of 15" summary above the table. */
export function EdgeTally({ rows, them }: { rows: { edge: Edge }[]; them: string }): React.ReactElement {
  const count = (e: Edge): number => rows.filter((r) => r.edge === e).length;
  const items = [
    { label: "CreatVid ahead", value: count("creatvid"), ours: true },
    { label: `${them} ahead`, value: count("them"), ours: false },
    { label: "Even or depends", value: count("tie") + count("depends"), ours: false },
  ];
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      {items.map((i) => (
        <span
          key={i.label}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-label",
            i.ours ? "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary" : "border-cv-border-strong bg-cv-bg-surface text-cv-text-primary",
          )}
        >
          <span className={cn("font-mono font-bold tabular-nums", i.ours && "text-cv-accent")}>{i.value}</span>
          {i.label}
        </span>
      ))}
    </div>
  );
}

export function CompareTable({
  rows,
  them,
}: {
  rows: { label: string; creatvid: string; them: string; edge: Edge; note?: string }[];
  them: string;
}): React.ReactElement {
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table className="w-full min-w-[720px] text-left text-body">
        <caption className="sr-only">CreatVid and {them} compared, one feature per row</caption>
        <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
          <tr>
            <th scope="col" className="w-[20%] px-4 py-3 font-semibold">
              Feature
            </th>
            <th scope="col" className="w-[33%] px-4 py-3 font-semibold text-cv-accent">
              CreatVid
            </th>
            <th scope="col" className="w-[33%] px-4 py-3 font-semibold">
              {them}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Edge
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="px-4 py-4 font-semibold text-cv-text-primary">
                {r.label}
              </th>
              <td className="px-4 py-4 text-cv-text-primary">{r.creatvid}</td>
              <td className="px-4 py-4 text-cv-text-primary">
                {r.them}
                {r.note ? <span className="mt-1.5 block text-label text-cv-text-secondary">{r.note}</span> : null}
              </td>
              <td className="px-4 py-4">
                <EdgeBadge edge={r.edge} them={them} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── "Pick X if…" cards ──────────────────────────────────────────────── */

export function PickCards({ cards }: { cards: { title: string; items: string[]; ours?: boolean }[] }): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {cards.map((c, i) => (
        <Reveal key={c.title} delay={i * 0.06} className="h-full">
          <div className={cn("flex h-full flex-col rounded-lg border bg-cv-bg-surface p-6", c.ours ? "border-cv-gold-muted" : "border-cv-border")}>
            <h3 className="text-title font-semibold text-cv-text-primary">{c.title}</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {c.items.map((item) => (
                <li key={item} className="flex gap-3 text-body text-cv-text-primary">
                  <Check className={cn("mt-1 size-4 shrink-0", c.ours ? "text-cv-accent" : "text-cv-text-secondary")} strokeWidth={c.ours ? 2.5 : 2} aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

/* ── A question-shaped section: H2 + paragraphs ──────────────────────── */

export function AnswerSection({ id, title, body }: { id: string; title: string; body: string[] }): React.ReactElement {
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
      <h2 id={id} className={H2}>
        {title}
      </h2>
      <div className="flex max-w-prose-cv flex-col gap-4">
        {body.map((p) => (
          <p key={p} className="text-body-lg leading-relaxed text-cv-text-primary [text-wrap:pretty]">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}

/* ── Section heading used down the page ──────────────────────────────── */

export function BlockHead({ id, title, lead }: { id: string; title: string; lead?: string }): React.ReactElement {
  return (
    <div className="mb-8 max-w-[680px]">
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {lead ? <p className={LEAD}>{lead}</p> : null}
    </div>
  );
}

/* ── Next steps ──────────────────────────────────────────────────────── */

export function RelatedCards({ cards }: { cards: { href: string; kicker: string; title: string; body: string }[] }): React.ReactElement {
  return (
    <section aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-section font-semibold text-cv-text-primary">
        Keep going
      </h2>
      <ul className={`mt-6 grid grid-cols-1 gap-4 ${cards.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"}`}>
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="group flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <span className="text-caption text-cv-text-secondary">{c.kicker}</span>
              <span className="mt-1 text-title font-semibold text-cv-text-primary">{c.title}</span>
              <span className="mt-2 line-clamp-3 text-body text-cv-text-secondary">{c.body}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                Open
                <ArrowUpRight className="size-4" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Where CreatVid is ahead: the vs page's CreatVid-edge rows as cards ─ */

export function EdgeList({
  rows,
  them,
}: {
  rows: { label: string; creatvid: string; them: string; edge: Edge }[];
  them: string;
}): React.ReactElement {
  const ours = rows.filter((r) => r.edge === "creatvid");
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      {ours.map((r, i) => (
        <li key={r.label}>
          <Reveal delay={(i % 3) * 0.05} className="h-full">
            <div className="flex h-full flex-col rounded-lg border border-cv-gold-muted bg-cv-bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-label font-semibold text-cv-text-primary">{r.label}</h3>
                <EdgeBadge edge="creatvid" them={them} />
              </div>
              <p className="mb-4 mt-3 text-body text-cv-text-primary">{r.creatvid}</p>
              <p className="mt-auto border-t border-cv-border pt-3 text-label text-cv-text-secondary">
                <span className="font-semibold">{them}:</span> {r.them}
              </p>
            </div>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

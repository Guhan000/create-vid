import { SourcesList } from "../content/SourcesList";
import { VideoLoop } from "./VideoLoop";
import { contentAssetUrl } from "@/lib/content/assets";
import { bestListSources, getBestList, type BestList, type BestPick } from "@/lib/content/best-lists";
import { KLING_GALLERY, VIDEO_MODELS, imageInputs, lengthLabel, type VideoModelEntry } from "@/lib/content/video-models";
import { ArrowUpRight, Check, ExternalLink } from "lucide-react";
import Link from "next/link";

// Blocks for "best X" Comparisons posts (registered in mdx-components.tsx).
// Every fact is read from lib/content/best-lists.ts, never retyped in the MDX
// (playbook §4b), so the table, the cards, the chooser and the JSON-LD agree.

const NO_LIST = { listStyle: "none", padding: 0 } as const;
const NO_ITEM = { padding: 0, margin: 0 } as const;

function TopPickBadge(): React.ReactElement {
  return (
    <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2 py-px align-middle text-caption font-semibold text-cv-accent">
      <Check className="size-3" strokeWidth={3} aria-hidden />
      Top pick
    </span>
  );
}

function postsTo(p: BestPick): string {
  return p.postsTo.length ? p.postsTo.join(", ") : "Download only";
}

/** The at-a-glance table: one row per pick, in rank order. */
export function CompetitorTable({ list }: { list: string }): React.ReactElement {
  const { picks, labels } = getBestList(list);
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table className="min-w-[700px]">
        <caption className="sr-only">The tools compared, in rank order</caption>
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Best for</th>
            <th scope="col">Starts at</th>
            <th scope="col">{labels.feature}</th>
            <th scope="col">Posts to</th>
          </tr>
        </thead>
        <tbody>
          {picks.map((p, i) => (
            <tr key={p.slug} className={p.ours ? "bg-cv-accent-wash" : undefined}>
              <td>
                <span className="font-mono text-cv-text-secondary">{i + 1}.</span>{" "}
                <a href={`#pick-${p.slug}`} data-plain className="font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                  {p.name}
                </a>
                {p.ours ? <TopPickBadge /> : null}
              </td>
              <td className="text-cv-text-primary">{p.bestFor}</td>
              <td className="whitespace-nowrap font-mono text-cv-text-primary">{p.entry.label}</td>
              <td className="text-cv-text-secondary">{p.feature}</td>
              <td className="text-cv-text-secondary">{postsTo(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PickCard({ pick, rank, labels }: { pick: BestPick; rank: number; labels: BestList["labels"] }): React.ReactElement {
  const facts = [
    { label: "Starts at", value: pick.entry.label, note: pick.entry.note },
    { label: "Entry plan makes", value: pick.entryMakes },
    { label: labels.feature, value: pick.feature },
    { label: "You give it", value: pick.input },
    { label: labels.extra, value: pick.extra },
    { label: "Voices", value: pick.voices },
    { label: "Posts to", value: postsTo(pick), note: pick.postsNote },
    { label: "Try it", value: pick.tryIt },
  ];
  return (
    <article
      id={`pick-${pick.slug}`}
      aria-labelledby={`pick-${pick.slug}-name`}
      className={`scroll-mt-24 rounded-lg border bg-cv-bg-surface p-5 sm:p-7 ${pick.ours ? "border-cv-gold-muted" : "border-cv-border"}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-label text-cv-text-secondary">#{rank}</span>
        <h3 id={`pick-${pick.slug}-name`} className="!mt-0 text-section font-semibold text-cv-text-primary">
          {pick.name}
        </h3>
        {pick.ours ? (
          <>
            <span className="rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2.5 py-0.5 text-caption font-semibold text-cv-accent">Top pick</span>
            <span className="text-caption text-cv-text-secondary">Our product</span>
          </>
        ) : null}
      </div>
      <p className="mt-3 text-cv-text-primary">{pick.verdict}</p>

      {pick.sample ? (
        <div className={`mt-5 ${pick.ours ? "max-w-[280px]" : ""}`}>
          <VideoLoop src={contentAssetUrl(pick.sample.video)} poster={contentAssetUrl(pick.sample.poster)} label={pick.sample.label} aspect="9/16" className="rounded-lg" />
          <p className="mt-2 text-caption text-cv-text-secondary">{pick.sample.label}</p>
        </div>
      ) : null}

      <ul className="mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2" style={NO_LIST}>
        {pick.strengths.map((s) => (
          <li key={s} className="flex gap-2.5 text-cv-text-primary" style={NO_ITEM}>
            <Check className="mt-1.5 size-4 shrink-0 text-cv-accent" strokeWidth={2.5} aria-hidden />
            <span>{s}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.label} className="bg-cv-bg-deep p-4">
            <dt className="text-caption text-cv-text-secondary">{f.label}</dt>
            <dd className="mt-1 text-body font-medium text-cv-text-primary">{f.value}</dd>
            {f.note ? <dd className="mt-1 text-caption text-cv-text-secondary">{f.note}</dd> : null}
          </div>
        ))}
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Best for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{pick.bestFor}</p>
        </div>
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Watch out for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{pick.watchOut}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-cv-border pt-4 text-label">
        {pick.internal ? (
          <Link href={pick.internal} data-plain className="inline-flex items-center gap-1 font-medium text-cv-text-primary underline-offset-4 hover:underline">
            See how CreatVid works
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <a href={pick.url} target="_blank" rel="noopener noreferrer" data-plain className="inline-flex items-center gap-1 font-medium text-cv-text-primary underline-offset-4 hover:underline">
            Visit {pick.name}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
      </div>
    </article>
  );
}

/** What one video costs on each tool's entry plan. */
export function CostTable({ list }: { list: string }): React.ReactElement {
  const { picks } = getBestList(list);
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table className="min-w-[640px]">
        <caption className="sr-only">Cost of one video on the entry plan of each tool</caption>
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Entry plan</th>
            <th scope="col">What it makes</th>
            <th scope="col">Per video (our math)</th>
          </tr>
        </thead>
        <tbody>
          {picks.map((p) => (
            <tr key={p.slug} className={p.ours ? "bg-cv-accent-wash" : undefined}>
              <td>{p.name}</td>
              <td className="whitespace-nowrap font-mono text-cv-text-primary">{p.entry.label}</td>
              <td className="text-cv-text-secondary">{p.entryMakes}</td>
              <td className="text-cv-text-primary">{p.perVideo ?? "Not worked out"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One card per pick, in rank order. */
export function PickCards({ list }: { list: string }): React.ReactElement {
  const { picks, labels } = getBestList(list);
  return (
    <div className="flex flex-col gap-6">
      {picks.map((p, i) => (
        <PickCard key={p.slug} pick={p} rank={i + 1} labels={labels} />
      ))}
    </div>
  );
}

/** "If you need X, pick Y." */
export function PickChooser({ list }: { list: string }): React.ReactElement {
  const { picks, chooser } = getBestList(list);
  const name = (slug: string): string => picks.find((p) => p.slug === slug)?.name ?? slug;
  return (
    <ul className="divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface" style={NO_LIST}>
      {chooser.map((c) => (
        <li key={c.need} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5" style={NO_ITEM}>
          <span className="text-cv-text-primary">{c.need}</span>
          <a href={`#pick-${c.pick}`} data-plain className="shrink-0 font-semibold text-cv-text-primary underline-offset-4 hover:underline">
            {name(c.pick)}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Every page the list's facts came from, with the check date. */
export function ListSources({ list }: { list: string }): React.ReactElement {
  const data = getBestList(list);
  return <SourcesList sources={bestListSources(data)} checked={data.checkedAt} headingId="list-sources-heading" />;
}

/* ── AI video models (/blog/best-ai-video-models) ────────────────────── */

/** The six AI Clip models at a glance, in rank order. Specs come from lib/ai-clip/models.ts. */
export function ModelTable(): React.ReactElement {
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table className="min-w-[700px]">
        <caption className="sr-only">AI video models compared, in rank order</caption>
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Best for</th>
            <th scope="col">Length</th>
            <th scope="col">Quality</th>
            <th scope="col">Speaks quoted lines</th>
            <th scope="col">Cost</th>
          </tr>
        </thead>
        <tbody>
          {VIDEO_MODELS.map((e, i) => (
            <tr key={e.model.id}>
              <td>
                <span className="font-mono text-cv-text-secondary">{i + 1}.</span>{" "}
                <a href={`#model-${slugOf(e.model.id)}`} data-plain className="font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                  {e.model.label}
                </a>
              </td>
              <td className="text-cv-text-primary">{e.tag}</td>
              <td className="whitespace-nowrap font-mono text-cv-text-primary">{lengthLabel(e.model)}</td>
              <td className="whitespace-nowrap text-cv-text-secondary">Up to {e.model.resolutions[e.model.resolutions.length - 1]}</td>
              <td className="text-cv-text-secondary">{e.speaks.startsWith("Yes") ? "Yes" : "Not documented"}</td>
              <td className="whitespace-nowrap text-cv-text-primary">{e.cost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function slugOf(id: string): string {
  return id.split("/")[1];
}

function ModelCard({ entry, rank }: { entry: VideoModelEntry; rank: number }): React.ReactElement {
  const m = entry.model;
  const facts = [
    { label: "Made by", value: m.provider },
    { label: "Length", value: lengthLabel(m) },
    { label: "Quality", value: m.resolutions.join(", ") },
    { label: "Image inputs", value: imageInputs(m) },
    { label: "Dialogue", value: entry.speaks },
    { label: "Cost", value: `${entry.cost} of the six` },
  ];
  return (
    <article id={`model-${slugOf(m.id)}`} aria-labelledby={`model-${slugOf(m.id)}-name`} className="scroll-mt-24 rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-label text-cv-text-secondary">#{rank}</span>
        <h3 id={`model-${slugOf(m.id)}-name`} className="!mt-0 text-section font-semibold text-cv-text-primary">
          {m.label}
        </h3>
        <span className="text-caption text-cv-text-secondary">{entry.tag}</span>
      </div>
      <p className="mt-3 text-cv-text-primary">{entry.verdict}</p>
      {entry.sample ? (
        <div className="mt-5 max-w-[280px]">
          <VideoLoop src={contentAssetUrl(entry.sample.video)} poster={contentAssetUrl(entry.sample.poster)} label={entry.sample.label} aspect="9/16" sound={entry.sample.sound} className="rounded-lg" />
          <p className="mt-2 text-caption text-cv-text-secondary">{entry.sample.label}</p>
        </div>
      ) : null}
      <ul className="mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2" style={NO_LIST}>
        {entry.strengths.map((s) => (
          <li key={s} className="flex gap-2.5 text-cv-text-primary" style={NO_ITEM}>
            <Check className="mt-1.5 size-4 shrink-0 text-cv-accent" strokeWidth={2.5} aria-hidden />
            <span>{s}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.label} className="bg-cv-bg-deep p-4">
            <dt className="text-caption text-cv-text-secondary">{f.label}</dt>
            <dd className="mt-1 text-body font-medium text-cv-text-primary">{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Best for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{m.bestFor}</p>
        </div>
        <div>
          <p className="text-label font-semibold text-cv-text-primary">Watch out for</p>
          <p className="mt-1 text-body text-cv-text-secondary">{entry.watchOut}</p>
        </div>
      </div>
      <div className="mt-5 border-t border-cv-border pt-4 text-label">
        <Link href="/ai-clip" data-plain className="inline-flex items-center gap-1 font-medium text-cv-text-primary underline-offset-4 hover:underline">
          Use {m.label}{" "}in CreatVid&rsquo;s AI Clip
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

/** One card per model, in rank order. */
export function ModelCards(): React.ReactElement {
  return (
    <div className="flex flex-col gap-6">
      {VIDEO_MODELS.map((e, i) => (
        <ModelCard key={e.model.id} entry={e} rank={i + 1} />
      ))}
    </div>
  );
}

/** More real Kling 4.0 outputs, side by side. */
export function KlingGallery(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {KLING_GALLERY.map((s) => (
        <figure key={s.video} className="mx-auto w-full max-w-[240px]">
          <VideoLoop src={contentAssetUrl(s.video)} poster={contentAssetUrl(s.poster)} label={s.label} aspect="9/16" className="rounded-lg" />
          <figcaption className="mt-2 text-caption text-cv-text-secondary">{s.label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

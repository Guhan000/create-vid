import { VideoLoop } from "../blog/VideoLoop";
import { Reveal } from "../landing/Reveal";
import { SpotlightLayer } from "../landing/SpotlightLayer";
import { H2, LEAD, SECTION, SectionHead } from "../seo/section-head";
import { CopyButton } from "./CopyButton";
import { nicheLabel, type NicheEntry } from "@/lib/content/niches";
import { Clapperboard, Quote } from "lucide-react";

// Body sections of a niche page, in page order. Each reads one block of the
// niche entry; none carries copy of its own beyond structural labels.

export function NicheSamples({ niche }: { niche: NicheEntry }): React.ReactElement | null {
  if (niche.samples.length === 0) return null;
  return (
    <section className={SECTION} aria-labelledby="samples-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="samples-heading" title={`${nicheLabel(niche)} videos made in CreatVid`} lead="Real renders, straight from the generator. No editing afterwards." />
        <ul className="flex flex-wrap justify-center gap-4">
          {niche.samples.map((s, i) => (
            <li key={s.video} className="w-[min(100%,260px)]">
              <Reveal delay={i * 0.08}>
                <VideoLoop src={s.video} poster={s.poster} label={s.label} aspect="9/16" sound={s.sound} className="rounded-xl" />
                <p className="mt-3 text-center text-caption text-cv-text-tertiary">{s.label}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function NicheHooks({ niche }: { niche: NicheEntry }): React.ReactElement {
  const { hooks } = niche;
  return (
    <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="hooks-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="hooks-heading" title={hooks.title} lead={hooks.lead} />
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {hooks.items.map((h, i) => (
            <li key={h}>
              <Reveal delay={(i % 2) * 0.05} className="h-full">
                <div className="flex h-full items-start gap-4 rounded-lg border border-cv-border bg-cv-bg-deep p-5">
                  <Quote className="mt-1 size-4 shrink-0 text-cv-text-tertiary" strokeWidth={1.75} aria-hidden />
                  <p className="flex-1 text-body-lg text-cv-text-primary [text-wrap:pretty]">{h}</p>
                  <CopyButton text={h} label="Copy hook" />
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function NicheScript({ niche }: { niche: NicheEntry }): React.ReactElement {
  const { script } = niche;
  const full = script.beats.map((b) => b.line).join(" ");
  return (
    <section className={SECTION} aria-labelledby="script-heading">
      <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="script-heading" className={H2}>
            {script.title}
          </h2>
          <p className={LEAD}>{script.lead}</p>
          <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
            <div className="min-w-0">
              <p className="text-caption text-cv-text-tertiary">Example script</p>
              <p className="truncate text-title font-semibold text-cv-text-primary">{script.name}</p>
              <p className="font-mono text-caption text-cv-text-tertiary">{script.length}</p>
            </div>
            <CopyButton text={full} label="Copy full script" />
          </div>
        </Reveal>

        <ol className="relative flex flex-col gap-4">
          <span className="absolute bottom-6 left-[19px] top-6 w-px bg-cv-border-strong" aria-hidden />
          {script.beats.map((b, i) => (
            <li key={b.time} className="relative flex gap-4">
              <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-mono text-label font-bold text-cv-text-primary">
                {i + 1}
              </span>
              <Reveal delay={i * 0.05} className="min-w-0 flex-1">
                <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-label font-semibold text-cv-text-primary">{b.label}</p>
                    <span className="font-mono text-caption text-cv-text-tertiary">{b.time}</span>
                  </div>
                  <p className="mt-2 text-body-lg text-cv-text-primary [text-wrap:pretty]">&ldquo;{b.line}&rdquo;</p>
                  <p className="mt-3 flex gap-2 text-body text-cv-text-secondary">
                    <Clapperboard className="mt-0.5 size-4 shrink-0 text-cv-text-tertiary" strokeWidth={1.75} aria-hidden />
                    <span>
                      <span className="sr-only">On screen: </span>
                      {b.visual}
                    </span>
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function NicheSettings({ niche }: { niche: NicheEntry }): React.ReactElement {
  const { settings } = niche;
  return (
    <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="settings-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="settings-heading" title={settings.title} lead={settings.lead} />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {settings.items.map((s, i) => (
            <li key={s.label}>
              <Reveal delay={(i % 3) * 0.06} className="h-full">
                <div className="flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-deep p-6">
                  <p className="text-caption font-medium text-cv-text-tertiary">{s.label}</p>
                  <p className="mt-1 text-title font-semibold text-cv-text-primary">{s.value}</p>
                  <p className="mt-3 text-body text-cv-text-secondary">{s.why}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function NicheSubgenres({ niche }: { niche: NicheEntry }): React.ReactElement {
  const { subgenres } = niche;
  return (
    <section className={SECTION} aria-labelledby="formats-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="formats-heading" title={subgenres.title} lead={subgenres.lead} />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subgenres.items.map((g, i) => (
            <li key={g.name}>
              <Reveal delay={(i % 3) * 0.06} className="h-full">
                <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong">
                  <SpotlightLayer />
                  <h3 className="relative text-title font-semibold text-cv-text-primary">{g.name}</h3>
                  <p className="relative mt-2 text-body text-cv-text-secondary">{g.what}</p>
                  <p className="relative mt-2 text-caption text-cv-text-tertiary">Look: {g.look}</p>
                  <figure className="relative mt-auto pt-5">
                    <div className="flex items-start gap-3 rounded-md border border-cv-border bg-cv-bg-deep p-4">
                      <blockquote className="flex-1 text-label italic text-cv-text-primary">{g.hook}</blockquote>
                      <CopyButton text={g.hook} label={`Copy ${g.name} hook`} className="size-7" />
                    </div>
                    <figcaption className="mt-2 text-caption text-cv-text-tertiary">Example hook</figcaption>
                  </figure>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function NicheCraft({ niche }: { niche: NicheEntry }): React.ReactElement {
  const { craft } = niche;
  return (
    <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="craft-heading">
      <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="craft-heading" className={H2}>
            {craft.title}
          </h2>
          <p className={LEAD}>{craft.lead}</p>
        </Reveal>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2">
          {craft.items.map((c, i) => (
            <li key={c.title}>
              <Reveal delay={(i % 2) * 0.05}>
                <span className="block h-px w-8 bg-cv-border-strong" aria-hidden />
                <h3 className="mt-4 text-title font-semibold text-cv-text-primary">{c.title}</h3>
                <p className="mt-2 text-body text-cv-text-secondary">{c.body}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

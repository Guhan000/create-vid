import { Reveal } from "../landing/Reveal";
import { SpotlightLayer } from "../landing/SpotlightLayer";
import type { ModePageContent } from "./mode-pages";
import { ModeMedia } from "./ModeMedia";
import { SectionHead, SECTION } from "./section-head";
import { cn } from "@/lib/utils";
import { Target } from "lucide-react";

const PHONE = "aspect-[9/16] w-[150px] rounded-lg border border-white/12 shadow-lg sm:w-[160px]";

function LookTag({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <span className="pointer-events-none absolute left-2.5 top-2.5 z-1 max-w-[calc(100%-1.25rem)] truncate rounded-xs border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-caption font-semibold text-white">
      {children}
    </span>
  );
}

export function ModeLooks({ content }: { content: ModePageContent }): React.ReactElement {
  const { looks } = content;
  const two = looks.items.length === 2;
  return (
    <section id="looks" className={SECTION} aria-labelledby="looks-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="looks-heading" title={looks.title} lead={looks.lead} />
        <div className={cn("mx-auto grid grid-cols-1 gap-4", two ? "max-w-[880px] md:grid-cols-2" : "md:grid-cols-3")}>
          {looks.items.map((look, i) => (
            <Reveal key={look.id} delay={i * 0.08}>
              <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-elevated transition duration-slow ease-cv hover:-translate-y-1 hover:border-cv-border-strong hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <SpotlightLayer />
                {/* media stage on the mode gradient; the phone peeks up from the divider */}
                <div className={cn("relative flex justify-center overflow-hidden border-b border-cv-border px-6 pb-0 pt-8", content.gradientClass)}>
                  <div className="translate-y-6 transition-transform duration-slow ease-cv group-hover:translate-y-3 motion-reduce:transition-none">
                    <ModeMedia media={look.media} label={look.label} className={PHONE}>
                      <LookTag>{look.label}</LookTag>
                    </ModeMedia>
                  </div>
                </div>
                <div className="relative flex flex-1 flex-col p-6">
                  <h3 className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{look.label}</h3>
                  <p className="mt-2 text-body text-cv-text-secondary [text-wrap:pretty]">{look.body}</p>
                  <dl className="mt-5 grid grid-cols-2 gap-2">
                    {look.specs.map((sp) => (
                      <div key={sp.label} className="rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2">
                        <dt className="text-caption text-cv-text-tertiary">{sp.label}</dt>
                        <dd className="text-label font-semibold text-cv-text-primary">{sp.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-auto flex items-start gap-2 pt-5 text-label text-cv-text-secondary">
                    <Target className="mt-0.5 size-4 shrink-0 text-cv-text-tertiary" strokeWidth={1.75} aria-hidden />
                    <span>
                      <span className="text-cv-text-primary">Best for:</span> {look.bestFor}
                    </span>
                  </p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

import { Takeaways } from "../compare/CompareParts";
import { Reveal } from "../landing/Reveal";
import { SpotlightLayer } from "../landing/SpotlightLayer";
import { Badge } from "../ui/Badge";
import { ModeGenerateButton } from "./ModeGenerateButton";
import { MODE_PAGE_LINKS, type ModePageContent } from "./mode-pages";
import { ModeMedia } from "./ModeMedia";
import Link from "next/link";
import { H2, LEAD, SECTION, SectionHead } from "./section-head";
import { getNiche, nicheLabel, nichePath } from "@/lib/content/niches";
import { ArrowRight, Check, Plus, Quote } from "lucide-react";

/* ── How it works: a real sequence, so numbered. Each step has a mini mock. */

type MockProps = { mock: ModePageContent["steps"]["mock"] };

function BriefMock({ mock }: MockProps): React.ReactElement {
  return (
    <div className="rounded-md border border-cv-border bg-cv-bg-deep px-3 py-3 text-label text-cv-text-primary" aria-hidden>
      {mock.brief}
      <span className="animate-cv-caret ml-0.5 text-cv-accent">|</span>
    </div>
  );
}

function PickMock({ mock }: MockProps): React.ReactElement {
  // First two picks read as "chosen", the rest as defaults.
  const chips = mock.picks.map((label, i) => ({ label, on: i < 2 }));
  return (
    <div className="flex flex-wrap gap-2" aria-hidden>
      {chips.map((c) => (
        <span
          key={c.label}
          className={
            c.on
              ? "inline-flex items-center gap-1.5 rounded-full border border-cv-gold-muted bg-cv-accent-wash px-3 py-1 text-caption text-cv-text-primary"
              : "rounded-full border border-cv-border bg-cv-bg-deep px-3 py-1 text-caption text-cv-text-secondary"
          }
        >
          {c.on ? <Check className="size-3 text-cv-accent" strokeWidth={2.5} /> : null}
          {c.label}
        </span>
      ))}
    </div>
  );
}

function RenderMock(): React.ReactElement {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <div className="flex items-center justify-between">
        <Badge tone="success">Ready</Badge>
        <span className="font-mono text-caption text-cv-text-tertiary">62s · 1080p</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-cv-bg-deep">
        <div className="h-full w-full rounded-full bg-cv-success/70" />
      </div>
    </div>
  );
}

const STEP_MOCKS: ((props: MockProps) => React.ReactElement)[] = [BriefMock, PickMock, RenderMock];

export function ModeSteps({ content }: { content: ModePageContent }): React.ReactElement {
  const { steps } = content;
  return (
    <section className={SECTION} aria-labelledby="steps-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="steps-heading" title={steps.title} lead={steps.lead} />
        <ol className="relative grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* connector through the step numbers (desktop) */}
          <span className="absolute left-[16.66%] right-[16.66%] top-10 hidden h-px bg-cv-border-strong md:block" aria-hidden />
          {steps.items.map((s, i) => {
            const Mock = STEP_MOCKS[i];
            return (
              <li key={s.title} className="relative">
                <Reveal delay={i * 0.1} className="h-full">
                  <div className="flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6">
                    <span className="relative z-1 flex size-8 items-center justify-center self-center rounded-full bg-cv-accent font-mono text-label font-bold text-cv-accent-ink">
                      {i + 1}
                    </span>
                    <h3 className="mt-5 text-center font-display text-xl font-bold tracking-tight text-cv-text-primary">{s.title}</h3>
                    <p className="mt-2 text-center text-body text-cv-text-secondary">{s.body}</p>
                    {Mock ? (
                      <div className="mt-auto pt-6">
                        <Mock mock={steps.mock} />
                      </div>
                    ) : null}
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ── Niches: each with a ready-made hook line ─────────────────────────── */

export function ModeNiches({ content }: { content: ModePageContent }): React.ReactElement {
  const { niches } = content;
  return (
    <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="niches-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="niches-heading" title={niches.title} lead={niches.lead} />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {niches.items.map((n, i) => (
            <li key={n.title}>
              <Reveal delay={(i % 3) * 0.06} className="h-full">
                <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-deep p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong">
                  <SpotlightLayer />
                  <h3 className="relative text-title text-cv-text-primary">{n.title}</h3>
                  <p className="relative mt-2 text-body text-cv-text-secondary">{n.body}</p>
                  <figure className="relative mt-auto pt-5">
                    <div className="flex gap-3 rounded-md border border-cv-border bg-cv-bg-surface p-4">
                      <Quote className="size-4 shrink-0 text-cv-text-tertiary" strokeWidth={1.75} aria-hidden />
                      <blockquote className="text-label italic text-cv-text-primary">{n.hook}</blockquote>
                    </div>
                    <figcaption className="mt-2 text-caption text-cv-text-tertiary">Example hook</figcaption>
                  </figure>
                  <NicheLink slug={n.niche} />
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Link from a niche card to its /videos/<slug> page, only while that page is live. */
function NicheLink({ slug }: { slug?: string }): React.ReactElement | null {
  const niche = slug ? getNiche(slug) : undefined;
  if (!niche || niche.status !== "live") return null;
  return (
    <Link
      href={nichePath(niche.slug)}
      className="relative mt-4 inline-flex items-center gap-1.5 text-label font-semibold text-cv-text-primary underline-offset-4 hover:underline"
    >
      {nicheLabel(niche)} video generator
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

/* ── Guides and free tools: in-body links to the pages that go deeper ── */

/* ── Key takeaways (optional, quotable summary under the hero) ───────── */

export function ModeTakeaways({ content }: { content: ModePageContent }): React.ReactElement | null {
  if (!content.takeaways?.length) return null;
  const updated = new Date(`${content.updatedAt}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <section className="px-4 pb-4 sm:px-6 lg:px-10" aria-label="Key takeaways">
      <Reveal className="mx-auto max-w-content">
        <Takeaways items={content.takeaways} />
        <p className="mt-3 text-caption text-cv-text-tertiary">
          Last updated <time dateTime={content.updatedAt}>{updated}</time>
        </p>
      </Reveal>
    </section>
  );
}

export function ModeGuides({ content }: { content: ModePageContent }): React.ReactElement {
  const { guides } = content;
  return (
    <section className={SECTION} aria-labelledby="guides-heading">
      <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
        <Reveal>
          <h2 id="guides-heading" className={H2}>
            {guides.title}
          </h2>
          <p className={LEAD}>{guides.lead}</p>
        </Reveal>
        <ul className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
          {guides.links.map((g, i) => (
            <li key={g.href}>
              <Reveal delay={i * 0.06}>
                <Link href={g.href} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-5">
                  <span>
                    <span className="block text-title font-semibold text-cv-text-primary underline-offset-4 group-hover:underline">{g.label}</span>
                    <span className="mt-1 block text-body text-cv-text-secondary">{g.note}</span>
                  </span>
                  <ArrowRight className="size-4 text-cv-text-tertiary transition-colors group-hover:text-cv-text-primary" aria-hidden />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── FAQ (mirrored as FAQPage JSON-LD in ModePage) ────────────────────── */

export function ModeFAQ({ content }: { content: ModePageContent }): React.ReactElement {
  return (
    <section className={SECTION} aria-labelledby="faq-heading">
      <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-heading" className={H2}>
            Questions, answered
          </h2>
          <p className={LEAD}>{content.faqLead}</p>
        </Reveal>
        <div className="flex flex-col border-t border-cv-border">
          {content.faqs.map((f) => (
            <details key={f.q} className="cv-details group border-b border-cv-border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-body-lg font-semibold text-cv-text-primary transition-colors duration-fast hover:text-cv-text-secondary [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-cv-border transition-colors duration-base group-open:border-cv-gold-muted group-open:bg-cv-accent-wash">
                  <Plus
                    className="size-4 text-cv-text-tertiary transition-transform duration-base ease-cv group-open:rotate-45 group-open:text-cv-accent"
                    aria-hidden
                  />
                </span>
              </summary>
              <p className="max-w-prose-cv pb-5 pr-12 text-body leading-relaxed text-cv-text-secondary">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Closing CTA, flanked by two sample renders on desktop ───────────── */

export function ModeCTA({ content }: { content: ModePageContent }): React.ReactElement {
  return (
    <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28" aria-labelledby="cta-heading">
      <Reveal className="relative mx-auto max-w-content overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-surface px-6 py-14 text-center sm:px-10 lg:py-20">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse 50% 70% at 50% 0%, rgba(201,162,39,0.18), transparent 70%)" }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -left-6 top-1/2 hidden w-[170px] -translate-y-1/2 -rotate-6 lg:block xl:left-10" aria-hidden>
          <ModeMedia media={content.cta.media[0]} label="Sample" autoplay showControl={false} className="aspect-[9/16] w-full rounded-lg border border-white/12 shadow-lg" />
        </div>
        <div className="pointer-events-none absolute -right-6 top-1/2 hidden w-[170px] -translate-y-1/2 rotate-6 lg:block xl:right-10" aria-hidden>
          <ModeMedia media={content.cta.media[1]} label="Sample" showControl={false} className="aspect-[9/16] w-full rounded-lg border border-white/12 shadow-lg" />
        </div>
        <div className="relative mx-auto max-w-[560px]">
          <h2 id="cta-heading" className={H2}>
            {content.cta.title}
          </h2>
          <p className={LEAD}>{content.cta.lead}</p>
          <div className="mt-8 flex justify-center">
            <ModeGenerateButton href={content.dashboardHref}>Generate your first video</ModeGenerateButton>
          </div>
          <nav aria-label="Other video modes" className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-label text-cv-text-tertiary">
            <span>Also try:</span>
            {MODE_PAGE_LINKS.filter((l) => l.href !== content.path).map((l) => (
              <Link key={l.href} href={l.href} className="text-cv-text-secondary underline-offset-4 transition-colors hover:text-cv-text-primary hover:underline pointer-coarse:-my-2 pointer-coarse:py-2">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </Reveal>
    </section>
  );
}

import { ModeGenerateButton } from "../seo/ModeGenerateButton";
import { H2, LEAD } from "../seo/section-head";
import { Reveal } from "../landing/Reveal";
import { Plus } from "lucide-react";

/** Accordion FAQ (same look as the mode pages). Pair with faqLd() for the JSON-LD. */
export function FaqList({
  faqs,
  headingId = "faq-heading",
  title = "Questions, answered",
  lead,
}: {
  faqs: { q: string; a: string }[];
  headingId?: string;
  title?: string;
  lead?: string;
}): React.ReactElement {
  return (
    <section aria-labelledby={headingId} className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
      <Reveal className="lg:sticky lg:top-28 lg:self-start">
        <h2 id={headingId} className={H2}>
          {title}
        </h2>
        {lead ? <p className={LEAD}>{lead}</p> : null}
      </Reveal>
      <div className="flex flex-col border-t border-cv-border">
        {faqs.map((f) => (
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
    </section>
  );
}

/** Closing call to action: a framed panel with a gold top glow. */
export function ContentCTA({
  title,
  lead,
  href,
  action = "Generate your first video",
  children,
}: {
  title: string;
  lead: string;
  href: string;
  action?: string;
  children?: React.ReactNode;
}): React.ReactElement {
  return (
    <Reveal className="relative overflow-hidden rounded-2xl border border-cv-border-strong bg-cv-bg-surface px-6 py-14 text-center sm:px-10 lg:py-20">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 50% 70% at 50% 0%, rgba(201,162,39,0.18), transparent 70%)" }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-[560px]">
        <h2 className={H2}>{title}</h2>
        <p className={LEAD}>{lead}</p>
        <div className="mt-8 flex justify-center">
          <ModeGenerateButton href={href}>{action}</ModeGenerateButton>
        </div>
        {children}
      </div>
    </Reveal>
  );
}

/** Faint gold grid + aura behind a page hero (same treatment as the landing). */
export function HeroBackdrop(): React.ReactElement {
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_40%_20%,black,transparent)]"
        style={{
          backgroundImage:
            "linear-gradient(var(--cv-grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--cv-grid-line) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -top-48 left-1/2 h-[560px] w-[900px] max-w-full -translate-x-1/2"
        style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(201,162,39,0.2), transparent 65%)" }}
        aria-hidden
      />
    </>
  );
}

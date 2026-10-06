import { Reveal } from "../landing/Reveal";

export const H2 =
  "font-display text-[clamp(2rem,2.5vw+1rem,3rem)] font-bold leading-tight tracking-tight text-cv-text-primary [text-wrap:balance]";
export const LEAD = "mt-4 text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]";
export const SECTION = "scroll-mt-24 px-4 py-16 sm:px-6 lg:px-10 lg:py-28";

/** Centered section title + lead, shared by every section on the mode pages. */
export function SectionHead({ id, title, lead }: { id: string; title: string; lead?: string }): React.ReactElement {
  return (
    <Reveal className="mx-auto mb-10 max-w-[680px] text-center lg:mb-14">
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {lead ? <p className={LEAD}>{lead}</p> : null}
    </Reveal>
  );
}

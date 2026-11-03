import { STYLE_IMAGES } from "./landing-samples";
import { Reveal } from "./Reveal";

/** Square style thumbnails - the same 1:1 images the dashboard style picker shows. */
export function LandingStyles(): React.ReactElement {
  return (
    <section
      id="styles"
      className="mx-auto max-w-page scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="styles-heading"
    >
      <Reveal className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h2
          id="styles-heading"
          className="max-w-[560px] font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Twenty looks. Pick one, every scene follows.
        </h2>
        <p className="max-w-[380px] text-base text-cv-text-secondary">
          Choose a visual style once and the whole video stays consistent -
          same palette, same lighting, scene after scene.
        </p>
      </Reveal>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5" aria-label="Visual styles">
        {STYLE_IMAGES.map((s, i) => (
          <li key={s.id}>
            <Reveal delay={(i % 5) * 0.05}>
              <figure className="group relative aspect-square overflow-hidden rounded-lg border border-cv-border bg-cv-bg-card transition-colors duration-slow hover:border-cv-border-strong">
                {/* eslint-disable-next-line @next/next/no-img-element -- dashboard style thumbnail from R2 */}
                <img
                  src={s.src}
                  alt={`${s.name} style example`}
                  width={560}
                  height={560}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 ease-cv group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent"
                  aria-hidden
                />
                <figcaption className="absolute inset-x-3 bottom-3">
                  <div className="font-display text-body-lg font-bold text-white">{s.name}</div>
                  <div className="mt-0.5 max-h-0 overflow-hidden text-caption text-white/75 opacity-0 transition-all duration-slow ease-cv group-hover:max-h-5 group-hover:opacity-100 pointer-coarse:max-h-5 pointer-coarse:opacity-100">
                    {s.hint}
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

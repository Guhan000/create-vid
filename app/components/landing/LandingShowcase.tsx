const logos = [
  "Fashionaire",
  "Northbeam",
  "Loop",
  "Verable",
  "Kettle&Co",
  "Studio Nine",
];

const statsBand = [
  { v: "40M+", l: "videos generated" },
  { v: "190+", l: "countries" },
  { v: "4.9/5", l: "creator rating" },
  { v: "~90s", l: "avg. render time" },
];

export function LandingLogoStrip(): React.ReactElement {
  return (
    <section className="mt-10 border-y border-cv-border px-4 py-9 sm:px-6 lg:px-10">
      <p className="mb-5 text-center font-mono text-[11px] font-medium tracking-[0.14em] text-cv-text-tertiary">
        TRUSTED BY 40,000+ CREATORS &amp; BRANDS
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-11 gap-y-5 opacity-55">
        {logos.map((lg) => (
          <span
            key={lg}
            className="font-display text-[19px] font-bold tracking-tight text-cv-text-primary"
          >
            {lg}
          </span>
        ))}
      </div>
    </section>
  );
}

export function LandingStatsBand(): React.ReactElement {
  return (
    <section className="border-y border-cv-border bg-cv-bg-elevated px-4 py-14 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1000px] grid-cols-2 gap-6 text-center sm:grid-cols-4">
        {statsBand.map((s) => (
          <div key={s.l}>
            <div className="font-display text-[clamp(1.9rem,4vw,2.5rem)] font-bold tracking-tight text-cv-accent">
              {s.v}
            </div>
            <div className="mt-1.5 text-[13px] text-cv-text-secondary">{s.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

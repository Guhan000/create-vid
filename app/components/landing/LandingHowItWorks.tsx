const steps = [
  {
    n: "01",
    title: "Start from a topic or script",
    body: "Give CreatVid a topic and audience, or paste your own script. It plans the scenes for you.",
  },
  {
    n: "02",
    title: "Pick visuals, voice & format",
    body: "Choose stock, moving image, or full AI video. Set the voice, captions, aspect ratio and length.",
  },
  {
    n: "03",
    title: "Generate, schedule, post",
    body: "Render in about 90 seconds, then schedule straight to TikTok, Reels and Shorts from one place.",
  },
] as const;

export function LandingHowItWorks(): React.ReactElement {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="how-heading"
    >
      <div className="rounded-[20px] border border-cv-border bg-cv-bg-elevated p-8 sm:p-12">
        <h2
          id="how-heading"
          className="mb-10 text-center font-display text-[clamp(1.6rem,3.5vw,2.1rem)] font-bold tracking-tight text-cv-text-primary sm:mb-11"
        >
          From idea to posted in three steps
        </h2>
        <ol className="grid gap-9 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n}>
              <div className="mb-4 font-mono text-[13px] font-semibold text-cv-accent">
                {s.n}
              </div>
              <div className="mb-[18px] h-px w-full bg-cv-border" />
              <h3 className="font-display text-[19px] font-semibold text-cv-text-primary">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-normal text-cv-text-secondary">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

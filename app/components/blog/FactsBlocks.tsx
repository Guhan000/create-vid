// MDX blocks for the fun facts video ideas post. Registered in mdx-components.tsx.

/* ── The eight lanes, as a jump list ─────────────────────────────────── */

const LANES: { n: string; name: string; id: string; why: string; format: string }[] = [
  { n: "01", name: "Space", id: "space-fact-video-ideas", why: "Huge numbers made small enough to picture", format: "Moving image · Digital Art" },
  { n: "02", name: "Animals", id: "animal-fact-video-ideas", why: "Abilities that sound invented", format: "Stock · Realistic" },
  { n: "03", name: "The human body", id: "human-body-fact-video-ideas", why: "Facts viewers can test while they watch", format: "Moving image · Digital Art" },
  { n: "04", name: "Food", id: "food-fact-video-ideas", why: "Something in their kitchen, explained", format: "Stock" },
  { n: "05", name: "Word origins", id: "word-origin-fact-video-ideas", why: "A word they say every day, with a past", format: "Moving image · Minimalist" },
  { n: "06", name: "Geography", id: "geography-fact-video-ideas", why: "Maps that turn out to be wrong", format: "Moving image · Minimalist" },
  { n: "07", name: "Everyday objects", id: "everyday-object-fact-video-ideas", why: "Why ordinary things look the way they do", format: "Stock · Realistic" },
  { n: "08", name: "Numbers and scale", id: "number-and-scale-fact-video-ideas", why: "Math that feels wrong and isn't", format: "Moving image · Minimalist" },
];

export function FactLanes(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {LANES.map((l) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={l.id} style={{ margin: 0, padding: 0 }}>
            <a
              href={`#${l.id}`}
              data-plain
              className="flex h-full flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <span className="flex items-baseline gap-3">
                <span className="font-mono text-label font-semibold text-cv-accent">{l.n}</span>
                <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{l.name}</span>
              </span>
              <span className="text-body text-cv-text-secondary">{l.why}</span>
              <span className="mt-auto border-t border-cv-border pt-2 text-caption text-cv-text-tertiary">{l.format}</span>
            </a>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Eight lanes, five ideas each. The second line under each lane is the CreatVid format that suits it. Pick one lane for your channel, then borrow at most one more.
      </figcaption>
    </figure>
  );
}

/* ── Famous facts, and the line you can actually say ─────────────────── */

const REWRITES: { popular: string; problem: string; say: string }[] = [
  {
    popular: "Greenland sharks live 400 years.",
    problem: "The 2016 study gave its largest shark 392 years, give or take 120. Its firm number is a lifespan of at least 272 years.",
    say: "The oldest Greenland shark in one study was at least 272 years old, and may have been close to 400.",
  },
  {
    popular: "Roman soldiers were paid in salt. That's where \"salary\" comes from.",
    problem: "\"Salary\" does come from the Latin salarium, which is linked to sal, salt. No Roman source says soldiers were paid in it.",
    say: "\"Salary\" comes from a Latin word tied to salt. Nobody knows exactly why.",
  },
  {
    popular: "Orange carrots were bred to honor William of Orange.",
    problem: "Orange carrots did take off in the Netherlands in the 1600s. Nothing from the time links them to the royal family.",
    say: "Most carrots used to be purple or yellow. The orange ones took over in the 1600s, in the Netherlands.",
  },
  {
    popular: "Your nose can detect a trillion different smells.",
    problem: "That's one 2014 estimate. Other researchers showed its math could produce almost any number, and the true figure is unknown.",
    say: "One study said a trillion smells. Other scientists say nobody can count them yet.",
  },
  {
    popular: "Archaeologists found 3,000-year-old honey in a pharaoh's tomb, and it was still edible.",
    problem: "Honey has been found in Egyptian tombs. The story of someone tasting it is everywhere online, but hard to trace to a source.",
    say: "Sealed honey almost never spoils. It's too dry and too acidic for microbes to grow in.",
  },
];

export function FactRewrite(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {REWRITES.map((r) => (
          <li key={r.popular} className="rounded-lg border border-cv-border bg-cv-bg-surface p-5" style={{ margin: 0 }}>
            <div className="text-body text-cv-text-tertiary">
              <span className="mr-2 font-mono text-caption font-semibold uppercase tracking-[0.06em]">Popular</span>
              <span className="line-through decoration-cv-border-strong">{r.popular}</span>
            </div>
            <div className="mt-2 text-caption leading-relaxed text-cv-text-secondary">{r.problem}</div>
            <div className="mt-3 rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body text-cv-text-primary">
              <span className="mr-2 font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">Say</span>
              {r.say}
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Five facts that get shared all the time, what the source actually says, and a version you can put in a script without a correction in the comments.
      </figcaption>
    </figure>
  );
}

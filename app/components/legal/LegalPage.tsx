import Link from "next/link";

type LegalSection = {
  title: string;
  body: React.ReactNode;
};

export function LegalPage({
  title,
  description,
  lastUpdated,
  sections,
}: {
  title: string;
  description: string;
  lastUpdated: string;
  sections: LegalSection[];
}): React.ReactElement {
  return (
    <main className="min-h-screen bg-cv-bg-deep text-cv-text-primary">
      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-cv-accent transition hover:text-cv-accent-hover"
        >
          <span aria-hidden>&larr;</span>
          Back to CreatVid
        </Link>

        <header className="border-b border-cv-border py-10">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-cv-text-tertiary">
            Last updated {lastUpdated}
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-cv-text-primary sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-cv-text-secondary">
            {description}
          </p>
        </header>

        <div className="space-y-8 py-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-display text-xl font-semibold tracking-tight text-cv-text-primary">
                {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-cv-text-secondary">
                {section.body}
              </div>
            </section>
          ))}
        </div>

        <footer className="border-t border-cv-border py-6 text-sm text-cv-text-tertiary">
          Questions? Contact{" "}
          <a
            href="mailto:support@creatvid.com"
            className="font-semibold text-cv-accent transition hover:text-cv-accent-hover"
          >
            support@creatvid.com
          </a>
          .
        </footer>
      </div>
    </main>
  );
}

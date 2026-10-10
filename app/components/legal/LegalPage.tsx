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
      <div className="mx-auto max-w-[44rem] px-4 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xs text-label font-medium text-cv-text-secondary transition-colors hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
        >
          <span aria-hidden>&larr;</span>
          Back to CreatVid
        </Link>

        <header className="border-b border-cv-border py-10">
          <h1 className="font-display text-[clamp(2rem,4vw+1rem,3rem)] font-bold leading-[1.1] tracking-[-0.03em] text-cv-text-primary [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-3 text-caption text-cv-text-tertiary">Last updated {lastUpdated}</p>
          <p className="mt-4 max-w-prose-cv text-body-lg text-cv-text-secondary [text-wrap:pretty]">
            {description}
          </p>
        </header>

        <div className="space-y-8 py-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary [text-wrap:balance]">
                {section.title}
              </h2>
              <div className="mt-3 max-w-prose-cv space-y-3 text-body-lg text-cv-text-secondary [text-wrap:pretty] [&_a]:text-cv-text-primary [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded-xs [&_code]:bg-cv-bg-card [&_code]:px-1 [&_code]:text-label">
                {section.body}
              </div>
            </section>
          ))}
        </div>

        <footer className="border-t border-cv-border py-6 text-body text-cv-text-tertiary">
          Questions? Contact{" "}
          <a
            href="mailto:support@creatvid.com"
            className="font-semibold text-cv-text-primary underline underline-offset-2 hover:text-cv-accent"
          >
            support@creatvid.com
          </a>
          , or reach the founder directly at{" "}
          <a
            href="mailto:guhan@creatvid.com"
            className="font-semibold text-cv-text-primary underline underline-offset-2 hover:text-cv-accent"
          >
            guhan@creatvid.com
          </a>
          .
        </footer>
      </div>
    </main>
  );
}

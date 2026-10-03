import { FullLogo } from "@/app/components/BrandLogo";
import Link from "next/link";

/** Full-screen branded frame shared by 404 / error / global-error. */
export function SystemMessage({
  code,
  title,
  description,
  actions,
}: {
  code: string;
  title: string;
  description: React.ReactNode;
  actions: React.ReactNode;
}): React.ReactElement {
  return (
    <main className="flex min-h-dvh flex-col bg-cv-bg-deep px-4 py-6 text-cv-text-primary sm:px-8">
      <Link
        href="/"
        className="self-start rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
      >
        <FullLogo variant="sidebar" />
      </Link>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-start justify-center gap-5 py-16">
        <span className="font-mono text-label font-semibold tabular-nums text-cv-accent">{code}</span>
        <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] sm:text-3xl">
          {title}
        </h1>
        <p className="text-body-lg text-cv-text-secondary">{description}</p>
        <div className="mt-2 flex flex-wrap gap-2">{actions}</div>
      </div>
    </main>
  );
}

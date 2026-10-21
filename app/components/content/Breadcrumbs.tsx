import type { Crumb } from "./json-ld";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

/** Visible breadcrumb trail; the last crumb is the current page. Mirrors breadcrumbLd(). */
export function Breadcrumbs({ crumbs, className }: { crumbs: Crumb[]; className?: string }): React.ReactElement {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-caption text-cv-text-tertiary">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.path} className="flex items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="text-cv-text-secondary">
                  {c.name}
                </span>
              ) : (
                <>
                  <Link href={c.path} className="transition-colors hover:text-cv-text-primary pointer-coarse:-my-2 pointer-coarse:py-2">
                    {c.name}
                  </Link>
                  <ChevronRight className="size-3" aria-hidden />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export type TocItem = { id: string; text: string };

/**
 * "On this page" list built from the article's h2s after render, with the
 * section currently being read marked (scroll-spy). Desktop: sticky in the
 * sidebar. Mobile: a collapsed <details> above the article.
 */
export function TableOfContents({
  articleId,
  variant,
}: {
  articleId: string;
  variant: "sidebar" | "inline";
}): React.ReactElement | null {
  const [items, setItems] = useState<TocItem[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const article = document.getElementById(articleId);
    if (!article) return;
    const headings = Array.from(article.querySelectorAll<HTMLHeadingElement>("h2[id]"));
    // Headings are read from the rendered DOM, so publish them on the next frame.
    const frame = requestAnimationFrame(() => setItems(headings.map((h) => ({ id: h.id, text: h.textContent ?? "" }))));

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      // A heading counts as "current" once it's in the top third of the screen.
      { rootMargin: "-80px 0px -66% 0px" },
    );
    headings.forEach((h) => io.observe(h));
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [articleId]);

  if (items.length === 0) return null;

  const list = (
    <ol className="flex flex-col">
      {items.map((it) => {
        const on = it.id === active;
        return (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              aria-current={on ? "location" : undefined}
              className={cn(
                "-ml-px block border-l py-1.5 pl-4 text-label leading-snug transition-colors duration-fast",
                on
                  ? "border-cv-accent text-cv-text-primary"
                  : "border-transparent text-cv-text-tertiary hover:text-cv-text-primary",
              )}
            >
              {it.text}
            </a>
          </li>
        );
      })}
    </ol>
  );

  if (variant === "inline") {
    return (
      <details className="cv-details group rounded-lg border border-cv-border bg-cv-bg-surface lg:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-label font-semibold text-cv-text-primary [&::-webkit-details-marker]:hidden">
          On this page
          <span className="text-caption font-normal text-cv-text-tertiary group-open:hidden">{items.length} sections</span>
        </summary>
        <nav aria-label="On this page" className="border-t border-cv-border px-4 py-3">
          <div className="border-l border-cv-border">{list}</div>
        </nav>
      </details>
    );
  }

  return (
    <nav aria-label="On this page">
      <p className="mb-3 text-caption font-semibold text-cv-text-primary">On this page</p>
      <div className="border-l border-cv-border">{list}</div>
    </nav>
  );
}

import { EXAMPLE_TITLES, EXAMPLE_TITLE_TOPIC, STYLE_BY_ID } from "@/lib/content/titles";

// Static snapshot of the generator's example set, used as preview art on
// /tools and in blog embeds. Divs, not a list, so blog prose list styles
// never reach it.

const SHOWN = ["question", "number", "punchy"] as const;

export function TitlePreview(): React.ReactElement {
  const titles = EXAMPLE_TITLES.filter((t) => (SHOWN as readonly string[]).includes(t.style));
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Titles for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_TITLE_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {titles.map((t) => (
          <div key={t.style} className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
                {STYLE_BY_ID[t.style].name}
              </span>
              <span className="font-mono text-caption text-cv-text-tertiary">{t.title.length}/100</span>
            </div>
            <span className="text-body font-semibold leading-snug text-cv-text-primary">{t.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

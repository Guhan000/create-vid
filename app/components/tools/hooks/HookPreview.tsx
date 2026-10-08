import { EXAMPLE_HOOKS, EXAMPLE_TOPIC, PATTERN_BY_ID } from "@/lib/content/hooks";

// Static snapshot of the generator's results (the example set), used as
// preview art on /tools and in blog embeds. Divs, not a list, so blog prose
// list styles never reach it.

export function HookPreview(): React.ReactElement {
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Hooks for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {EXAMPLE_HOOKS.slice(0, 3).map((h) => (
          <div key={h.pattern} className="flex flex-col gap-2 px-4 py-3.5">
            <span className="self-start rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
              {PATTERN_BY_ID[h.pattern].name}
            </span>
            <span className="text-body font-medium leading-snug text-cv-text-primary">{h.line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

import { CAPTION_STYLE_BY_ID, EXAMPLE_CAPTIONS, EXAMPLE_CAPTION_TOPIC, splitAtPreview } from "@/lib/content/captions";

// Static snapshot of the generator's example set, used as preview art on
// /tools and in blog embeds. Divs, not a list, so blog prose list styles
// never reach it.

const SHOWN = ["context", "question", "short"] as const;

export function CaptionPreview(): React.ReactElement {
  const captions = EXAMPLE_CAPTIONS.filter((c) => (SHOWN as readonly string[]).includes(c.style));
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Captions for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_CAPTION_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {captions.map((c) => {
          const { shown, hidden } = splitAtPreview(c.text, "instagram");
          return (
            <div key={c.style} className="flex flex-col gap-2 px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
                  {CAPTION_STYLE_BY_ID[c.style].name}
                </span>
                <span className="font-mono text-caption text-cv-text-tertiary">{c.text.length}/2,200</span>
              </div>
              <span className="text-body leading-snug text-cv-text-primary">
                {shown}
                {hidden ? <span className="text-cv-text-tertiary">{hidden}</span> : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

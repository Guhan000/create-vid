import { EXAMPLE_HASHTAGS, EXAMPLE_HASHTAG_TOPIC, HASHTAG_PLATFORMS, buildPlatformSet } from "@/lib/content/hashtags";

// Static snapshot of the generator's example set, used as preview art on
// /tools and in blog embeds. Divs, not a list, so blog prose list styles
// never reach it.

export function HashtagPreview(): React.ReactElement {
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Hashtags for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_HASHTAG_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {HASHTAG_PLATFORMS.map((p) => {
          const set = buildPlatformSet(EXAMPLE_HASHTAGS, p.id);
          return (
            <div key={p.id} className="flex flex-col gap-2 px-4 py-3.5">
              <span className="text-caption font-medium text-cv-text-secondary">{p.name}</span>
              <div className="flex flex-wrap gap-1.5">
                {set.tags.map((t, i) => (
                  <span
                    key={t}
                    className={
                      i < set.lead
                        ? "rounded-full border border-cv-accent/50 bg-cv-accent-wash px-2 py-0.5 font-mono text-caption text-cv-text-primary"
                        : "rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 font-mono text-caption text-cv-text-primary"
                    }
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

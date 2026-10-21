import { EXAMPLE_IDEAS, EXAMPLE_IDEA_TOPIC, FORMAT_BY_ID } from "@/lib/content/video-ideas";

// Static snapshot of the generator's example set, used as preview art on
// /tools and in blog embeds. Divs, not a list, so blog prose list styles
// never reach it.

const SHOWN = ["mistake", "versus", "fact"] as const;

export function VideoIdeasPreview(): React.ReactElement {
  const ideas = EXAMPLE_IDEAS.filter((i) => (SHOWN as readonly string[]).includes(i.format));
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Ideas for: <span className="font-medium text-cv-text-secondary">{EXAMPLE_IDEA_TOPIC}</span>
      </div>
      <div className="divide-y divide-cv-border">
        {ideas.map((i) => (
          <div key={i.format} className="flex flex-col gap-2 px-4 py-3.5">
            <span className="self-start rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
              {FORMAT_BY_ID[i.format].name}
            </span>
            <span className="text-body font-semibold leading-snug text-cv-text-primary">{i.title}</span>
            <span className="text-caption italic text-cv-text-tertiary">&ldquo;{i.hook}&rdquo;</span>
          </div>
        ))}
      </div>
    </div>
  );
}

import { AGE_BY_ID, EXAMPLE_STORY, EXAMPLE_STORY_AGE, readAloudSeconds } from "@/lib/content/bedtime-stories";
import { clock } from "@/lib/content/speech-time";

// Static snapshot of the generator's example story, used as preview art on
// /tools and in blog embeds. Divs, not paragraphs, so blog prose styles never
// reach it.

export function BedtimeStoryPreview(): React.ReactElement {
  const shown = [EXAMPLE_STORY.paragraphs[0], EXAMPLE_STORY.paragraphs[EXAMPLE_STORY.paragraphs.length - 1]];
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="flex items-center justify-between gap-3 border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        <span>{AGE_BY_ID[EXAMPLE_STORY_AGE].label}</span>
        <span className="font-mono">{clock(readAloudSeconds(EXAMPLE_STORY))} read aloud</span>
      </div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <span className="font-display text-title font-bold leading-snug text-cv-text-primary">{EXAMPLE_STORY.title}</span>
        <span className="line-clamp-3 text-body leading-relaxed text-cv-text-secondary">{shown[0]}</span>
        <span className="text-center font-mono text-caption text-cv-text-tertiary">· · ·</span>
        <span className="line-clamp-2 text-body italic leading-relaxed text-cv-text-secondary">{shown[1]}</span>
      </div>
    </div>
  );
}

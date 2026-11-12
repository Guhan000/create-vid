import { EXAMPLE_PROMPTS, EXAMPLE_TARGET, TARGET_BY_ID } from "@/lib/content/video-prompts";

/**
 * Static preview of the AI Video Prompt Generator for its /tools card and the
 * blog embed: the first example prompt with its AUDIO line set apart.
 */
export function VideoPromptPreview(): React.ReactElement {
  const example = EXAMPLE_PROMPTS[0];
  const [body, audio] = example.prompt.split(/\nAUDIO:\s*/);
  return (
    <div className="w-full max-w-[460px] rounded-lg border border-cv-border-strong bg-cv-bg-deep p-5 text-left shadow-[0_16px_40px_rgba(0,0,0,0.45)]" aria-hidden>
      <div className="flex items-center justify-between gap-3">
        <span className="text-label font-semibold text-cv-text-primary">{example.angle}</span>
        <span className="rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2.5 py-0.5 text-caption font-medium text-cv-text-primary">{TARGET_BY_ID[EXAMPLE_TARGET].label}</span>
      </div>
      <p className="mt-3 line-clamp-4 text-body text-cv-text-secondary">{body}</p>
      {audio ? (
        <p className="mt-3 line-clamp-1 rounded-md border border-cv-border px-3 py-1.5 text-caption text-cv-text-secondary">
          <span className="mr-1.5 font-mono font-semibold uppercase tracking-[0.06em] text-cv-accent">Audio</span>
          {audio}
        </p>
      ) : null}
    </div>
  );
}

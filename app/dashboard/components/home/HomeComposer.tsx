"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { Composer } from "@/app/dashboard/components/create/Composer";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { ArrowRight, Images } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

const FACELESS_PATH = "/dashboard/create/faceless";

/** Starter topics: one tap fills the composer. Specific, so they model a good brief. */
const IDEAS = [
  "5 deep-sea creatures that look alien",
  "How the Roman Empire fell, in 60 seconds",
  "3 money habits that quietly build wealth",
  "The unsolved mystery of the Dyatlov Pass",
] as const;

/**
 * Home quick start. Hands the topic to the Faceless form through its existing
 * `?brief=` handoff (the same one the free tools use); everything else is
 * chosen there. An empty submit just opens Faceless.
 */
export function HomeComposer(): React.ReactElement {
  const router = useRouter();
  const fieldId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = useState("");

  function start(): void {
    const brief = topic.trim().slice(0, MAX_VIDEO_PROMPT_LENGTH);
    router.push(brief ? `${FACELESS_PATH}?brief=${encodeURIComponent(brief)}` : FACELESS_PATH);
  }

  return (
    <div id="home-composer" className="flex flex-col gap-3">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          start();
        }}
      >
        <Composer
          ref={textareaRef}
          id={fieldId}
          value={topic}
          onChange={setTopic}
          maxLength={MAX_VIDEO_PROMPT_LENGTH}
          rows={3}
          ariaLabel="Video topic"
          placeholder="Describe a video. A topic, a story, a list…"
          textareaClassName="min-h-24"
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              start();
            }
          }}
          toolbar={
            <span className="inline-flex items-center gap-1.5 px-1 text-label font-medium text-cv-text-secondary">
              <Images className="size-4 text-cv-text-tertiary" aria-hidden />
              Faceless video
            </span>
          }
          trailing={
            <button type="submit" className={buttonClasses({ variant: "primary", size: "md" })}>
              Start
              <ArrowRight className="size-4" aria-hidden />
            </button>
          }
        />
      </form>
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-caption text-cv-text-tertiary">Try</span>
        <div className="cv-scroll-fade-x flex min-w-0 gap-2 sm:flex-wrap">
          {IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => {
                setTopic(idea);
                textareaRef.current?.focus();
              }}
              className="cv-hit relative inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md border border-dashed border-cv-border-strong px-2.5 text-label text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-solid hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent pointer-coarse:h-9"
            >
              {idea}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

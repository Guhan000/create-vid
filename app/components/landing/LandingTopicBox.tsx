"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { LoginButton } from "../LoginButton";

const FACELESS_PATH = "/dashboard/create/faceless";
const IDEAS = ["Why Rome fell, in 60 seconds", "5 money habits nobody teaches", "The con man who sold the Eiffel Tower"] as const;

/**
 * Topic box for the final CTA. The topic rides through login into the
 * Faceless form via the existing `?brief=` hand-off (same as the free tools);
 * an empty box just opens the Faceless form.
 */
export function LandingTopicBox(): React.ReactElement {
  const [topic, setTopic] = useState("");
  const brief = topic.trim();
  const nextPath = brief ? `${FACELESS_PATH}?brief=${encodeURIComponent(brief)}` : FACELESS_PATH;

  return (
    <div className="mx-auto mt-8 w-full max-w-xl">
      <form
        className="flex flex-col gap-2 rounded-2xl border border-cv-border-strong bg-cv-bg-surface/85 p-2 shadow-xl backdrop-blur-md transition-[border-color,box-shadow] duration-base ease-cv focus-within:border-cv-gold-muted focus-within:shadow-glow sm:flex-row sm:items-center"
        onSubmit={(e) => {
          // Enter in the box behaves like pressing the button (which opens login or goes straight in).
          e.preventDefault();
          e.currentTarget.querySelector<HTMLButtonElement>("button")?.click();
        }}
      >
        <label htmlFor="cta-topic" className="sr-only">
          What&rsquo;s your video about?
        </label>
        <input
          id="cta-topic"
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="What’s your video about?"
          maxLength={300}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 bg-transparent px-4 text-body-lg text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
        />
        <LoginButton
          nextPath={nextPath}
          className="h-12 w-full shrink-0 gap-2 whitespace-nowrap rounded-xl border-0 bg-cv-accent px-6 text-body font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]"
        >
          Create your first video
          <ArrowRight className="size-4" aria-hidden />
        </LoginButton>
      </form>

      <ul className="mt-3 flex flex-wrap items-center justify-center gap-2" aria-label="Topic ideas">
        {IDEAS.map((idea) => (
          <li key={idea}>
            <button
              type="button"
              onClick={() => setTopic(idea)}
              className="rounded-full border border-cv-border-strong bg-cv-bg-elevated/95 px-3 py-1 text-caption text-cv-text-secondary transition-colors duration-base hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
            >
              {idea}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

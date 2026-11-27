"use client";

import { ModeGenerateButton } from "../seo/ModeGenerateButton";
import { Field } from "../ui/Field";
import { Textarea } from "../ui/Input";
import { nicheCreateHref, type NicheEntry } from "@/lib/content/niches";
import { trackGoal } from "@/lib/analytics/track";
import { cn } from "@/lib/utils";
import { AudioLines, Captions, Clapperboard, Mic, MonitorPlay, Music } from "lucide-react";
import { useState } from "react";

/**
 * Hero card on a niche page: the brief comes pre-filled for the niche, the
 * idea chips swap it, and Generate opens the create flow with the text
 * carried over (?brief= for FacelessVideoForm and AvatarVideoForm, ?prompt= for AiClipForm and AiFilmForm).
 */
export function NicheBriefCard({ niche }: { niche: NicheEntry }): React.ReactElement {
  const [brief, setBrief] = useState(niche.brief.value);
  const summary = niche.clip
    ? [
        { Icon: Clapperboard, label: "Model", value: niche.clip.model },
        { Icon: MonitorPlay, label: "Quality", value: niche.clip.quality },
        { Icon: AudioLines, label: "Sound", value: niche.clip.sound },
      ]
    : [
        { Icon: Mic, label: "Voice", value: niche.studio.voice },
        { Icon: Captions, label: "Captions", value: niche.studio.captions },
        { Icon: Music, label: "Music", value: niche.studio.music },
      ];
  const href = nicheCreateHref(niche, brief.trim() || niche.brief.value);

  return (
    <div className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface text-left shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
      <div className="flex items-center gap-3 border-b border-cv-border bg-cv-bg-deep px-5 py-3 sm:px-6">
        <div className="flex gap-1.5" aria-hidden>
          {/* macOS window controls - fixed system colors */}
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /> {/* design-tokens-ignore */}
          <span className="size-2.5 rounded-full bg-[#febc2e]" /> {/* design-tokens-ignore */}
          <span className="size-2.5 rounded-full bg-[#28c840]" /> {/* design-tokens-ignore */}
        </div>
        <p className="flex-1 truncate text-center text-label font-semibold text-cv-text-primary">New {niche.noun ?? niche.name.toLowerCase()} video</p>
        <span className="font-mono text-caption text-cv-text-tertiary">{niche.clip?.spec ?? niche.studio.spec ?? "9:16 · 60s"}</span>
      </div>

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <Field id="niche-brief" label={niche.brief.label}>
          <Textarea
            id="niche-brief"
            rows={4}
            maxLength={600}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            className="min-h-28 resize-none"
          />
          <div className="flex flex-wrap gap-2" aria-label="Ideas">
            {niche.brief.ideas.map((idea, i) => (
              <button
                key={idea}
                type="button"
                onClick={() => setBrief(idea)}
                aria-pressed={brief === idea}
                className={cn(
                  "inline-flex h-8 max-w-full items-center truncate rounded-full border px-3 text-caption transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  brief === idea
                    ? "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary"
                    : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                  // two ideas on phones keep the card short; all of them from sm
                  i >= 2 && "hidden sm:inline-flex",
                )}
              >
                {idea}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-3 divide-x divide-cv-border rounded-lg border border-cv-border bg-cv-bg-deep/50">
          {summary.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-start gap-3 px-3 py-3 sm:px-4">
              <Icon className="mt-0.5 hidden size-4 shrink-0 text-cv-text-tertiary sm:block" strokeWidth={1.75} aria-hidden />
              <dl className="min-w-0">
                <dt className="text-caption text-cv-text-tertiary">{label}</dt>
                <dd className="line-clamp-2 text-label text-cv-text-primary" title={value}>
                  {value}
                </dd>
              </dl>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2" onClickCapture={() => trackGoal("niche_cta_click", { niche: niche.slug })}>
          <ModeGenerateButton href={href} className="w-full">
            Generate {niche.noun ?? niche.name.toLowerCase()} video
          </ModeGenerateButton>
          <p className="text-center text-caption text-cv-text-tertiary">Your idea is carried into the studio. Tweak anything before you render.</p>
        </div>
      </div>
    </div>
  );
}

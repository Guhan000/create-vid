import { LANDING_MEDIA } from "./landing-media";
import { MediaSlot } from "./MediaSlot";
import { Reveal } from "./Reveal";
import { SpotlightLayer } from "./SpotlightLayer";
import { cn } from "@/lib/utils";
import { Music, Play, SlidersHorizontal } from "lucide-react";

const voices = [
  { name: "Adam", tone: "Deep narrator", accent: "US", avatar: "bg-cv-avatar-1" },
  { name: "Rachel", tone: "Calm, clear", accent: "US", avatar: "bg-cv-avatar-2" },
  { name: "Antoni", tone: "Warm storyteller", accent: "US", avatar: "bg-cv-avatar-3" },
  { name: "Charlotte", tone: "Bright, upbeat", accent: "UK", avatar: "bg-cv-avatar-4" },
  { name: "Daniel", tone: "Authoritative", accent: "UK", avatar: "bg-cv-avatar-5" },
  { name: "Bella", tone: "Soft, intimate", accent: "US", avatar: "bg-cv-avatar-1" },
] as const;

// Real entries from lib/music/catalog.ts.
const tracks = [
  { name: "Cinematic Rise", mood: "Cinematic", len: "0:42" },
  { name: "Hype Drop", mood: "Hype", len: "0:32" },
  { name: "Lo-fi Study", mood: "Lofi", len: "0:50" },
  { name: "Pulse In The Dark", mood: "Suspense", len: "0:38" },
] as const;

const BARS = [0.35, 0.7, 0.5, 0.95, 0.6, 0.8, 0.4, 0.75, 0.55, 0.9, 0.45, 0.65] as const;

function Wave({ active, count = 12 }: { active: boolean; count?: number }): React.ReactElement {
  return (
    <span className="flex h-6 items-center gap-[3px]" aria-hidden>
      {BARS.slice(0, count).map((h, i) => (
        <span
          key={i}
          className={cn(
            "animate-cv-eq w-[3px] rounded-full",
            active
              ? "bg-cv-accent"
              : "bg-cv-text-tertiary [animation-play-state:paused] group-hover:bg-cv-text-secondary group-hover:[animation-play-state:running]",
          )}
          style={{ height: `${h * 22}px`, animationDelay: `${i * 0.09}s` }}
        />
      ))}
    </span>
  );
}

function VoicePanel(): React.ReactElement {
  return (
    <div className="group/panel relative flex h-full flex-col overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated p-6 sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">
            Voices people mistake for human
          </h3>
          <p className="mt-2 max-w-[44ch] text-body leading-relaxed text-cv-text-secondary">
            Browse a deep voice library, filter by gender, age and accent, and
            preview any voice before you spend a credit.
          </p>
        </div>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-deep px-3 py-1.5 text-caption font-semibold text-cv-text-secondary sm:inline-flex">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          Filters
        </span>
      </div>

      <ul className="grid gap-2.5 sm:grid-cols-2">
        {voices.map((v, i) => {
          const active = i === 0;
          return (
            <li
              key={v.name}
              className={cn(
                "group flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-base",
                active
                  ? "border-cv-gold-muted bg-cv-accent-wash"
                  : "border-cv-border bg-cv-bg-deep/50 hover:border-cv-border-strong",
              )}
            >
              <MediaSlot
                src={LANDING_MEDIA.voices[i]}
                grad="none"
                alt={`${v.name} voice`}
                className={cn("size-9 flex-none rounded-full", !LANDING_MEDIA.voices[i] && v.avatar)}
              >
                <span className="absolute inset-0 flex items-center justify-center font-mono text-label font-bold text-white">
                  {v.name[0]}
                </span>
              </MediaSlot>
              <div className="min-w-0 flex-1">
                <div className="text-label font-semibold text-cv-text-primary">{v.name}</div>
                <div className="truncate font-mono text-caption text-cv-text-tertiary">
                  {v.tone} · {v.accent}
                </div>
              </div>
              <Wave active={active} count={6} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MusicPanel(): React.ReactElement {
  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated p-6 sm:p-8">
      <SpotlightLayer />
      <h3 className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">
        A soundtrack under every scene
      </h3>
      <p className="mt-2 text-body leading-relaxed text-cv-text-secondary">
        Browse tracks by mood &mdash; cinematic, hype, lofi, suspense and
        more &mdash; and set exactly how loud it sits under the voice.
      </p>

      {/* now playing */}
      <div className="mt-6 rounded-lg border border-cv-border-strong bg-cv-bg-deep p-4">
        <div className="flex items-center gap-3">
          <span className="relative flex size-11 flex-none items-center justify-center rounded-md bg-cv-accent text-cv-accent-ink">
            <Music className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-label font-semibold text-cv-text-primary">{tracks[0].name}</div>
            <div className="font-mono text-caption text-cv-text-tertiary">{tracks[0].mood}</div>
          </div>
          <Wave active count={9} />
        </div>
        <div className="mt-3.5 h-1 overflow-hidden rounded-full bg-cv-bg-card">
          <div className="animate-cv-render h-full w-[97%] rounded-full bg-cv-accent" />
        </div>
        <div className="mt-1.5 flex justify-between font-mono text-caption text-cv-text-tertiary">
          <span>music volume 20%</span>
          <span>{tracks[0].len}</span>
        </div>
      </div>

      <ul className="mt-3 flex flex-col">
        {tracks.slice(1).map((t) => (
          <li
            key={t.name}
            className="flex items-center gap-3 border-b border-cv-border py-3 last:border-b-0"
          >
            <span className="flex size-7 items-center justify-center rounded-full border border-cv-border text-cv-text-secondary">
              <Play className="h-2.5 w-2.5 translate-x-px" fill="currentColor" aria-hidden />
            </span>
            <span className="flex-1 text-label font-medium text-cv-text-primary">{t.name}</span>
            <span className="font-mono text-caption text-cv-text-tertiary">{t.mood}</span>
            <span className="w-10 text-right font-mono text-caption text-cv-text-tertiary">{t.len}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LandingSound(): React.ReactElement {
  return (
    <section
      id="sound"
      className="mx-auto max-w-page scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="sound-heading"
    >
      <Reveal className="mx-auto mb-12 max-w-[640px] text-center">
        <h2
          id="sound-heading"
          className="mb-3 font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Sound is half the video
        </h2>
        <p className="text-base text-cv-text-secondary">
          Narration and background music are mixed into every render, so the
          file you download is ready to post as-is.
        </p>
      </Reveal>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Reveal className="h-full">
          <VoicePanel />
        </Reveal>
        <Reveal delay={0.1} className="h-full">
          <MusicPanel />
        </Reveal>
      </div>
    </section>
  );
}

import { Reveal } from "../landing/Reveal";
import { SpotlightLayer } from "../landing/SpotlightLayer";
import { STYLE_IMAGES } from "../landing/landing-samples";
import type { ModeFeature, ModePageContent, Presenter } from "./mode-pages";
import { ClipVideo } from "./ClipVideo";
import { r2Url } from "./ModeMedia";
import { SectionHead, SECTION } from "./section-head";
import { CAPTION_STYLES, type CaptionStyle } from "@/lib/captions/styles";
import { GAMEPLAY_GAMES } from "@/lib/gameplay/catalog";
import { cn } from "@/lib/utils";
import {
  AudioLines,
  CalendarClock,
  Captions,
  FileText,
  Gamepad2,
  Gauge,
  Mic,
  Move,
  Music,
  Palette,
  Play,
  RectangleVertical,
  Smile,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

const FEATURE_ICONS: Record<ModeFeature["icon"], LucideIcon> = {
  script: FileText,
  voice: Mic,
  captions: Captions,
  styles: Palette,
  motion: Move,
  music: Music,
  format: RectangleVertical,
  schedule: CalendarClock,
  presenters: Users,
  lipsync: AudioLines,
  character: Smile,
  games: Gamepad2,
  quality: Gauge,
};

/** What a headline visual can draw from: the page content + server-resolved photos. */
type VisualProps = { content: ModePageContent; presenters: Presenter[] };

const CARD =
  "group relative flex h-full flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-deep transition-colors duration-slow ease-cv hover:border-cv-border-strong";

/* ── Mini product visuals for the four headline features ──────────────── */

function ScriptVisual({ content }: VisualProps): React.ReactElement {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {content.features.scriptLines.map((l, i) => (
        <div
          key={l.tag}
          className="flex items-center gap-3 rounded-md border border-cv-border bg-cv-bg-surface px-3 py-2"
          style={{ opacity: 1 - i * 0.22 }}
        >
          <span className="w-16 shrink-0 font-mono text-caption text-cv-text-tertiary">{l.tag}</span>
          <span className="truncate text-label text-cv-text-primary">{l.text}</span>
        </div>
      ))}
    </div>
  );
}

// Deterministic bar heights so server and client render the same waveform.
const BARS = Array.from({ length: 44 }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 1.7) * 60 + Math.cos(i * 0.6) * 18)));
function VoiceVisual({ content }: VisualProps): React.ReactElement {
  return (
    <div aria-hidden>
      <div className="flex items-center gap-3 rounded-md border border-cv-border bg-cv-bg-surface p-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink">
          <Play className="size-3 translate-x-px" fill="currentColor" />
        </span>
        <div className="flex h-8 flex-1 items-center gap-[3px] overflow-hidden">
          {BARS.map((h, i) => (
            <span
              key={i}
              className={i < 16 ? "w-[3px] shrink-0 rounded-full bg-cv-accent" : "w-[3px] shrink-0 rounded-full bg-cv-border-strong"}
              style={{ height: `${Math.min(h, 100)}%` }}
            />
          ))}
        </div>
        <span className="font-mono text-caption text-cv-text-tertiary">0:07</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {content.features.voices.map((v, i) => (
          <span
            key={v}
            className={
              i === 0
                ? "rounded-full border border-cv-gold-muted bg-cv-accent-wash px-3 py-1 text-caption text-cv-text-primary"
                : "rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-secondary"
            }
          >
            {v}
          </span>
        ))}
      </div>
    </div>
  );
}

const CAPTION_SAMPLES: { id: string; words: string[]; hl: number }[] = [
  { id: "tiktok", words: ["this", "changes", "everything"], hl: 1 },
  { id: "hormozi", words: ["YOU", "NEED", "THIS"], hl: 2 },
];

/** Caption specimen drawn from the real render config (lib/captions/styles.ts). */
function CaptionSpecimen({ style, words, hl }: { style: CaptionStyle; words: string[]; hl: number }): React.ReactElement {
  const r = style.render;
  const stroke = r.strokeColor && r.strokeWidth ? `${(r.strokeWidth / 4).toFixed(1)}px ${r.strokeColor}` : undefined;
  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-md border border-cv-border">
      <div className="flex aspect-[16/9] items-center justify-center px-3" style={{ background: style.preview.background }}>
        <span
          className="text-center leading-tight"
          style={{
            fontFamily: r.fontFamily,
            fontWeight: r.fontWeight,
            fontSize: `${Math.round(20 * r.fontSizeFactor)}px`,
            letterSpacing: `${r.letterSpacing}em`,
            textTransform: r.textTransform,
            color: r.color,
            textShadow: r.textShadow ?? undefined,
            WebkitTextStroke: stroke,
            paintOrder: "stroke fill",
          }}
        >
          {words.map((w, i) => (
            <span key={w} style={i === hl ? { color: r.highlightColor ?? r.color } : undefined}>
              {i > 0 ? " " : null}
              {w}
            </span>
          ))}
        </span>
      </div>
      <span className="border-t border-cv-border bg-cv-bg-surface px-3 py-2 text-caption text-cv-text-secondary">{style.label}</span>
    </div>
  );
}

function CaptionsVisual(): React.ReactElement {
  return (
    <div className="flex gap-3" aria-hidden>
      {CAPTION_SAMPLES.map(({ id, words, hl }) => {
        const style = CAPTION_STYLES.find((c) => c.id === id);
        return style ? <CaptionSpecimen key={id} style={style} words={words} hl={hl} /> : null;
      })}
    </div>
  );
}

function StylesVisual(): React.ReactElement {
  return (
    <div className="grid grid-cols-5 gap-2" aria-hidden>
      {STYLE_IMAGES.slice(0, 10).map((s) => (
        <div key={s.id} className="relative overflow-hidden rounded-sm border border-cv-border">
          {/* eslint-disable-next-line @next/next/no-img-element -- R2 style thumbnail */}
          <img src={s.src} alt="" width={96} height={96} loading="lazy" className="aspect-square w-full object-cover" />
        </div>
      ))}
    </div>
  );
}

function PresentersVisual({ presenters }: VisualProps): React.ReactElement {
  return (
    <div className="grid grid-cols-5 gap-2" aria-hidden>
      {presenters.slice(0, 10).map((p, i) => (
        <div
          key={p.id}
          className={cn(
            "relative overflow-hidden rounded-sm border bg-cv-bg-surface",
            i === 0 ? "border-cv-accent" : "border-cv-border",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- R2 presenter photo */}
          <img src={p.src} alt="" width={96} height={96} loading="lazy" className="aspect-square w-full object-cover object-top" />
        </div>
      ))}
    </div>
  );
}

function CharacterVisual({ content }: VisualProps): React.ReactElement | null {
  const prompt = content.features.prompt;
  if (!prompt) return null;
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="flex gap-3 rounded-md border border-cv-border bg-cv-bg-surface p-3">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-cv-accent" strokeWidth={1.75} />
        <p className="text-label text-cv-text-primary">{prompt.text}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {prompt.tags.map((t) => (
          <span key={t} className="rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-secondary">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function GamesVisual({ content }: VisualProps): React.ReactElement {
  return (
    <div className="grid grid-cols-5 gap-2" aria-hidden>
      {GAMEPLAY_GAMES.map((g) => {
        const src = r2Url(g.clips[0].objectKey);
        return (
          <div
            key={g.id}
            className={cn(
              "relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-sm border p-2",
              content.gradientClass,
              g.id === "minecraft" ? "border-cv-accent" : "border-cv-border",
            )}
          >
            {src ? <ClipVideo src={src} label={g.label} showControl={false} className="absolute inset-0" /> : null}
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
            <span className="relative text-caption font-semibold leading-tight text-white">{g.label}</span>
          </div>
        );
      })}
    </div>
  );
}

const VISUALS: Partial<Record<ModeFeature["icon"], (props: VisualProps) => React.ReactElement | null>> = {
  script: ScriptVisual,
  voice: VoiceVisual,
  captions: CaptionsVisual,
  styles: StylesVisual,
  presenters: PresentersVisual,
  character: CharacterVisual,
  games: GamesVisual,
};

/* ── Section ──────────────────────────────────────────────────────────── */

export function ModeFeatures({
  content,
  presenters,
}: {
  content: ModePageContent;
  presenters: Presenter[];
}): React.ReactElement {
  const { features } = content;
  return (
    <section className={`${SECTION} border-y border-cv-border bg-cv-bg-surface`} aria-labelledby="features-heading">
      <div className="mx-auto max-w-content">
        <SectionHead id="features-heading" title={features.title} lead={features.lead} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.items.map((f, i) => {
            const Icon = FEATURE_ICONS[f.icon];
            const Visual = VISUALS[f.icon];
            return (
              <Reveal key={f.title} delay={(i % 4) * 0.06} className={Visual ? "sm:col-span-2" : undefined}>
                <article className={`${CARD} ${Visual ? "p-6 sm:p-8" : "p-6"}`}>
                  <SpotlightLayer />
                  <div className="relative flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-text-primary">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                    </span>
                    <h3 className={Visual ? "font-display text-xl font-bold tracking-tight text-cv-text-primary" : "text-title text-cv-text-primary"}>
                      {f.title}
                    </h3>
                  </div>
                  <p className="relative mt-3 text-body text-cv-text-secondary [text-wrap:pretty]">{f.body}</p>
                  {Visual ? (
                    <div className="relative mt-6 pt-1 lg:mt-auto">
                      <div className="lg:pt-6">
                        <Visual content={content} presenters={presenters} />
                      </div>
                    </div>
                  ) : null}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

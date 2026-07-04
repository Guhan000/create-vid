import {
  ArrowRight,
  Captions,
  Film,
  Gamepad2,
  ImageIcon,
  MessagesSquare,
  Mic2,
  Play,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type MediaShape = "landscape" | "portrait" | "square";

type CreateOption = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  mediaLabel: string;
  mediaShape: MediaShape;
  mediaType: "image" | "video";
  mediaSrc?: string;
  posterSrc?: string;
  mediaAlt: string;
  details: {
    icon: LucideIcon;
    label: string;
  }[];
};

const mediaShapeClass: Record<MediaShape, string> = {
  landscape: "aspect-video w-full",
  portrait: "aspect-[9/16] h-full max-h-[15rem] w-auto",
  square: "aspect-square h-full max-h-[13rem] w-auto",
};

const createOptions: CreateOption[] = [
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    description:
      "Build narrated shorts from a brief, then shape voice, visuals, captions, and music.",
    icon: Film,
    mediaLabel: "Faceless preview",
    mediaShape: "landscape",
    mediaType: "video",
    mediaAlt: "Faceless video workflow preview",
    details: [
      { icon: Mic2, label: "Voiceover" },
      { icon: Captions, label: "Captions" },
    ],
  },
  {
    href: "/dashboard/create/avatar",
    label: "Avatar",
    description:
      "Make presenter-led clips for product explainers, UGC, and direct-response ads.",
    icon: UserRound,
    mediaLabel: "Avatar sample",
    mediaShape: "portrait",
    mediaType: "video",
    mediaAlt: "Avatar video workflow preview",
    details: [
      { icon: UserRound, label: "Presenter" },
      { icon: Mic2, label: "Scripted audio" },
    ],
  },
  {
    href: "/dashboard/create/talking-character",
    label: "Talking Character",
    description:
      "Direct a character-led short with expressive delivery and a social-first frame.",
    icon: MessagesSquare,
    mediaLabel: "Character sample",
    mediaShape: "square",
    mediaType: "image",
    mediaAlt: "Talking character workflow preview",
    details: [
      { icon: MessagesSquare, label: "Dialogue" },
      { icon: Captions, label: "Subtitles" },
    ],
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    description:
      "Pair portrait gameplay footage with generated narration, captions, and pacing.",
    icon: Gamepad2,
    mediaLabel: "Gameplay preview",
    mediaShape: "portrait",
    mediaType: "video",
    mediaAlt: "Gameplay video workflow preview",
    details: [
      { icon: Gamepad2, label: "Portrait clip" },
      { icon: Captions, label: "Hook text" },
    ],
  },
];

function MediaPreview({ option }: { option: CreateOption }): React.ReactElement {
  const Icon = option.icon;
  const hasMedia = Boolean(option.mediaSrc);

  return (
    <div className="flex h-56 items-center justify-center overflow-hidden rounded-lg border border-cv-border bg-cv-bg-deep p-2 sm:h-60 xl:h-52">
      <div
        className={`relative isolate flex overflow-hidden rounded-md border border-cv-border/80 bg-cv-bg-surface transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.015] ${mediaShapeClass[option.mediaShape]}`}
      >
        {option.mediaSrc && option.mediaType === "image" ? (
          <Image
            src={option.mediaSrc}
            alt={option.mediaAlt}
            fill
            sizes="(min-width: 1280px) 24vw, (min-width: 640px) 45vw, 92vw"
            className="object-cover"
          />
        ) : null}

        {option.mediaSrc && option.mediaType === "video" ? (
          <video
            src={option.mediaSrc}
            poster={option.posterSrc}
            className="h-full w-full object-cover"
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={option.mediaAlt}
          />
        ) : null}

        {!hasMedia ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright">
              {option.mediaType === "video" ? (
                <Play className="h-5 w-5 fill-current" aria-hidden />
              ) : (
                <ImageIcon className="h-5 w-5" aria-hidden />
              )}
            </span>
            <span className="min-w-0 text-xs font-medium leading-snug text-cv-text-secondary">
              {option.mediaLabel}
            </span>
          </div>
        ) : null}

        <span className="pointer-events-none absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep/90 text-cv-gold-bright">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
    </div>
  );
}

export default function DashboardCreateHomePage(): React.ReactElement {
  return (
    <section className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-1 pb-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <div className="cv-dashboard-rise flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface/65 px-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-cv-text-primary">
              Choose a video workflow
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-cv-text-tertiary">
              Start from the format that matches the asset you want to produce.
            </p>
          </div>
          <span className="w-fit rounded-full border border-cv-border bg-cv-bg-deep/70 px-3 py-1 text-xs font-medium text-cv-text-secondary">
            4 formats
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {createOptions.map((option, index) => {
            const Icon = option.icon;

            return (
              <Link
                key={option.href}
                href={option.href}
                style={{ animationDelay: `${80 + index * 55}ms` }}
                className="cv-dashboard-rise group flex min-h-[27rem] flex-col overflow-hidden rounded-xl border border-cv-border bg-cv-bg-card text-left transition duration-200 ease-out hover:border-cv-border-strong hover:bg-cv-bg-elevated active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep motion-safe:hover:-translate-y-1 motion-reduce:transform-none"
              >
                <MediaPreview option={option} />

                <div className="flex flex-1 flex-col gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/70 text-cv-gold-bright">
                        <Icon className="h-4.5 w-4.5" aria-hidden />
                      </span>
                      <h3 className="min-w-0 text-base font-semibold tracking-tight text-cv-text-primary">
                        {option.label}
                      </h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-cv-text-tertiary">
                      {option.description}
                    </p>
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2">
                    {option.details.map(({ icon: DetailIcon, label }) => (
                      <span
                        key={label}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-deep/65 px-2.5 text-xs font-medium text-cv-text-secondary"
                      >
                        <DetailIcon
                          className="h-3.5 w-3.5 text-cv-gold-bright"
                          aria-hidden
                        />
                        {label}
                      </span>
                    ))}
                  </div>

                  <span className="inline-flex min-h-10 items-center justify-between gap-2 rounded-lg border border-cv-border bg-cv-bg-deep/70 px-3 text-sm font-semibold text-cv-text-primary transition-colors duration-200 group-hover:border-cv-gold-muted group-hover:text-cv-gold-bright">
                    Open workflow
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

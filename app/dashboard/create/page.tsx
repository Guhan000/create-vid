import { MediaThumb } from "../components/create/ui";
import {
  Captions,
  Film,
  Gamepad2,
  MessagesSquare,
  Mic2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

type CreateOption = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Sample media — drop files at these /public paths to light the card up. */
  mediaVideo?: string;
  mediaImage?: string;
  mediaAlt: string;
  details: {
    icon: LucideIcon;
    label: string;
  }[];
};

const createOptions: CreateOption[] = [
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    description:
      "Narrated shorts from a brief — voice, visuals, captions, and music.",
    icon: Film,
    mediaVideo: "/examples/faceless-moving-ai.mp4",
    mediaImage: "/dashboard/modes/faceless.webp",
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
      "Presenter-led clips for product explainers, UGC, and direct-response ads.",
    icon: UserRound,
    mediaVideo: "/examples/avatar.mp4",
    mediaImage: "/dashboard/modes/avatar.webp",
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
      "Character-led shorts with expressive delivery and a social-first frame.",
    icon: MessagesSquare,
    mediaVideo: "/examples/talking-character.mp4",
    mediaImage: "/dashboard/modes/talking-character.webp",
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
      "Portrait gameplay footage paired with generated narration and captions.",
    icon: Gamepad2,
    mediaVideo: "/examples/gameplay.mp4",
    mediaImage: "/dashboard/modes/gameplay.webp",
    mediaAlt: "Gameplay video workflow preview",
    details: [
      { icon: Gamepad2, label: "Portrait clip" },
      { icon: Captions, label: "Hook text" },
    ],
  },
];

export default function DashboardCreateHomePage(): React.ReactElement {
  return (
    <section className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-1 pb-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-cv-text-primary">
            Choose a video mode
          </h2>
          <p className="mt-0.5 text-sm text-cv-text-tertiary">
            Start from the format that matches what you want to produce.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {createOptions.map((option) => {
            const Icon = option.icon;

            return (
              <Link
                key={option.href}
                href={option.href}
                className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface transition-colors hover:border-cv-border-strong hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep"
              >
                <div className="p-1.5 pb-0">
                  <MediaThumb
                    video={option.mediaVideo}
                    image={option.mediaImage}
                    alt={option.mediaAlt}
                    kind="video"
                    aspectClass="aspect-video"
                  />
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon
                      className="h-4 w-4 shrink-0 text-cv-gold-bright"
                      aria-hidden
                    />
                    <h3 className="min-w-0 truncate text-sm font-semibold tracking-tight text-cv-text-primary">
                      {option.label}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-cv-text-tertiary">
                    {option.description}
                  </p>

                  <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                    {option.details.map(({ icon: DetailIcon, label }) => (
                      <span
                        key={label}
                        className="inline-flex items-center gap-1 rounded-md border border-cv-border px-1.5 py-0.5 text-[11px] font-medium text-cv-text-secondary"
                      >
                        <DetailIcon
                          className="h-3 w-3 text-cv-text-tertiary"
                          aria-hidden
                        />
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

import { HoverVideo } from "../landing/HoverVideo";
import { ClipVideo } from "./ClipVideo";
import type { ModeMedia as ModeMediaSpec, Presenter } from "./mode-pages";
import { PRESENTER_NAMES } from "./mode-pages";
import { publicObjectUrl } from "@/lib/r2/public-url";
import { cn } from "@/lib/utils";

// Mode pages are prerendered at build, where the R2_PUBLIC_BASE_URL runtime
// secret may not be set, so fall back to the production media domain.
const R2_PUBLIC_BASE_URL = "https://media.creatvid.com";

/** Public URL for an R2 object. */
export function r2Url(key: string): string | null {
  const base = process.env.R2_PUBLIC_BASE_URL?.trim() || R2_PUBLIC_BASE_URL;
  return publicObjectUrl(base, key);
}

/** Presenter photos for the avatar page (server only - needs the bucket URL). */
export function resolvePresenters(): Presenter[] {
  return PRESENTER_NAMES.flatMap((name) => {
    const src = r2Url(`avatars/${name}.webp`);
    return src ? [{ id: name.toLowerCase(), label: name, src }] : [];
  });
}

/**
 * One 9:16 media tile: a sample (poster → video on hover), a still image, or a
 * raw R2 clip. Children (badges) are layered on top. Server component.
 */
export function ModeMedia({
  media,
  label,
  className,
  children,
  autoplay = false,
  showControl = true,
}: {
  media: ModeMediaSpec;
  label: string;
  className?: string;
  children?: React.ReactNode;
  autoplay?: boolean;
  showControl?: boolean;
}): React.ReactElement | null {
  if (media.kind === "sample") {
    return (
      <HoverVideo sample={media.sample} inViewAutoplay={autoplay} showControl={showControl} className={className}>
        {children}
      </HoverVideo>
    );
  }
  if (media.kind === "r2clip") {
    const src = r2Url(media.key);
    if (!src) return null;
    return (
      <ClipVideo src={src} label={label} showControl={showControl} className={className}>
        {children}
      </ClipVideo>
    );
  }
  const src = media.kind === "image" ? media.src : r2Url(media.key);
  if (!src) return null;
  return (
    <div className={cn("relative overflow-hidden bg-cv-bg-card", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- R2 still */}
      <img
        src={src}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform ease-cv group-hover:scale-110 motion-reduce:transition-none"
        style={{ transitionDuration: "2.4s" }}
      />
      {children}
    </div>
  );
}

import { cn } from "@/lib/utils";

const VIDEO_RE = /\.(mp4|webm|mov)(\?.*)?$/i;

/**
 * A media placeholder that becomes real media once `src` is set in
 * `landing-media.ts`. Empty → gradient + whatever mock overlay is passed as
 * children. Set → muted looping video or image, children still layered on top
 * (pass `overlayWhenFilled={false}` to drop the mock text once the asset lands).
 */
export function MediaSlot({
  src,
  grad,
  className,
  children,
  overlayWhenFilled = false,
  alt = "",
}: {
  src?: string;
  grad: string;
  className?: string;
  children?: React.ReactNode;
  overlayWhenFilled?: boolean;
  alt?: string;
}): React.ReactElement {
  const filled = Boolean(src);
  return (
    <div
      className={cn("relative overflow-hidden", className)}
      style={filled ? undefined : { background: grad }}
    >
      {filled && src ? (
        VIDEO_RE.test(src) ? (
          <video
            className="absolute inset-0 h-full w-full object-cover"
            src={src}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary user-supplied marketing asset
          <img
            className="absolute inset-0 h-full w-full object-cover"
            src={src}
            alt={alt}
            loading="lazy"
          />
        )
      ) : null}
      {!filled || overlayWhenFilled ? children : null}
    </div>
  );
}

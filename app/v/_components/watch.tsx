import type { Metadata } from "next";
import Link from "next/link";
import { Archivo, Instrument_Sans } from "next/font/google";
import { FilmReel, MagicWand } from "@phosphor-icons/react/dist/ssr";
import { WATCH_INDEXABLE } from "@/lib/studio/share";
import { btnPrimary, focusRing } from "../../(app)/_components/ui";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument-sans", display: "swap" });
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

/** The public pages' metadata (W-D2): title, the frame as the link preview, and noindex for now. */
export function watchMetadata({ title, description, image, path }: { title: string; description: string; image: string | null; path: string }): Metadata {
  const images = image ? [{ url: image, width: 1200, height: 630, alt: title }] : undefined;
  return {
    title: `${title} · CreatVid`,
    description,
    alternates: { canonical: path },
    robots: WATCH_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { type: "video.other", title, description, url: path, siteName: "CreatVid", images },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

/** The public frame: the app's colors and fonts, a slim bar, no sidebar and no account. */
export function WatchFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={`studio-root ${sans.variable} ${display.variable} flex min-h-dvh flex-col`}>
      <header className="flex h-14 items-center justify-between border-b border-st-line px-4 sm:px-8">
        <Link href="/" aria-label="CreatVid" className={`flex items-center gap-2 rounded-lg p-1 ${focusRing}`}>
          <FilmReel size={22} weight="fill" className="text-st-gold" />
          <span className="st-title text-[16px]">CreatVid</span>
        </Link>
        <Link href="/home" className={`rounded-lg px-2.5 py-1.5 text-[13.5px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text ${focusRing}`}>
          Open CreatVid
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col px-4 pb-16 pt-6 sm:px-8 sm:pt-10">{children}</main>
    </div>
  );
}

/** The video, sized for its shape and the screen; it streams from the media host. */
export function WatchVideo({ src, poster, aspect, title, priority }: { src: string; poster: string | null; aspect: string; title: string; priority?: boolean }) {
  const [w, h] = aspect.split(":").map(Number);
  const ratio = w && h ? `${w} / ${h}` : "9 / 16";
  const tall = (h ?? 16) > (w ?? 9);
  return (
    <div className={`mx-auto w-full overflow-hidden rounded-2xl border border-st-line bg-black ${tall ? "max-w-[min(420px,calc(60dvh*9/16))] lg:max-w-[min(420px,calc(78dvh*9/16))]" : "max-w-[880px]"}`} style={{ aspectRatio: ratio }}>
      <video src={src} poster={poster ?? undefined} controls playsInline preload={priority ? "metadata" : "none"} aria-label={title} className="size-full object-contain" />
    </div>
  );
}

export function MadeWith() {
  return (
    <p className="flex items-center gap-1.5 text-[13px] text-st-text-3">
      <FilmReel size={15} weight="fill" className="text-st-gold" />
      Made with CreatVid
    </p>
  );
}

export function MakeOneLikeThis({ href }: { href: string }) {
  return (
    <Link href={href} className={`${btnPrimary} h-11 px-5`}>
      <MagicWand size={18} weight="fill" />
      Make one like this
    </Link>
  );
}

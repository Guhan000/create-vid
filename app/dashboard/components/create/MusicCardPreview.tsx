import { Sparkles } from "lucide-react";
import { aiMusicStyleFor, type MusicMode } from "@/lib/music/ai-styles";
import type { MusicTrack } from "@/lib/music/catalog";
import { cn } from "@/lib/utils";
import { trackArtClass } from "./setting-previews";

/** Art for the Music setting card: the track's colour, marked when the music is AI-composed. */
export function MusicCardPreview({
  track,
  mode,
}: {
  track: MusicTrack | null;
  mode: MusicMode;
}): React.ReactElement {
  if (!track || mode === "none") {
    return (
      <span className="absolute inset-0 flex items-center justify-center text-caption text-cv-text-tertiary">
        No music
      </span>
    );
  }
  // A composed style always shows its style's colour, whichever track it came from.
  const artId = mode === "ai" ? aiMusicStyleFor(track)?.trackId ?? track.id : track.id;
  return (
    <>
      <span className={cn("absolute inset-0 opacity-90", trackArtClass(artId))} />
      {mode === "ai" ? (
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-cv-bg-deep/80 px-2 py-0.5 text-caption font-medium text-cv-text-primary backdrop-blur-sm">
          <Sparkles className="size-3 text-cv-accent" aria-hidden />
          AI
        </span>
      ) : null}
    </>
  );
}

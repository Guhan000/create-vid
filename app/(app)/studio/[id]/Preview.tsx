"use client";

import { useEffect, useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import type { Edl } from "@/lib/engine/edl-types";
import { StudioEpisode } from "@/remotion/studio/StudioEpisode";
import { totalFrames, type Playhead } from "./playhead";

/**
 * The preview (E-D1): the same StudioEpisode composition Lambda renders, so
 * what plays here is what Export makes. Its frame is the shared playhead.
 */
export function Preview({ edl, playhead, className }: { edl: Edl; playhead: Playhead; className?: string }) {
  const ref = useRef<PlayerRef>(null);

  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    playhead.attach(p);
    const onFrame = (e: { detail: { frame: number } }) => playhead.set({ frame: e.detail.frame });
    const onPlay = () => playhead.set({ playing: true });
    const onPause = () => playhead.set({ playing: false });
    p.addEventListener("frameupdate", onFrame);
    p.addEventListener("seeked", onFrame);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    p.addEventListener("ended", onPause);
    return () => {
      p.removeEventListener("frameupdate", onFrame);
      p.removeEventListener("seeked", onFrame);
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
      p.removeEventListener("ended", onPause);
      playhead.attach(null);
    };
  }, [playhead]);

  const ratio = `${edl.width} / ${edl.height}`;
  return (
    <div className={`relative mx-auto max-h-full max-w-full overflow-hidden rounded-xl bg-black ${className ?? ""}`} style={{ aspectRatio: ratio }}>
      <Player
        ref={ref}
        component={StudioEpisode}
        inputProps={{ edl }}
        durationInFrames={totalFrames(edl)}
        fps={edl.fps || 30}
        compositionWidth={edl.width}
        compositionHeight={edl.height}
        style={{ width: "100%", height: "100%" }}
        clickToPlay
        spaceKeyToPlayOrPause={false}
        doubleClickToFullscreen
        acknowledgeRemotionLicense
      />
    </div>
  );
}

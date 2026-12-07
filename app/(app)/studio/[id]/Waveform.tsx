"use client";

import { useEffect, useState } from "react";
import { getAudioData, getWaveformPortion, type MediaUtilsAudioData } from "@remotion/media-utils";

/** Decoded audio, once per file for the session (E-D9). A file that can't be read just has no waveform. */
const cache = new Map<string, Promise<MediaUtilsAudioData | null>>();

export const audioUrl = (src: string) => (src.startsWith("static:") ? `/${src.slice(7)}` : src);

function load(src: string): Promise<MediaUtilsAudioData | null> {
  const url = audioUrl(src);
  let p = cache.get(url);
  if (!p) {
    p = getAudioData(url).catch(() => null);
    cache.set(url, p);
  }
  return p;
}

/** Bars for `seconds` of a sound from `offset` into its file, drawn `width` px wide. */
export function Waveform({ src, offset = 0, seconds, width, className }: { src: string; offset?: number; seconds: number; width: number; className?: string }) {
  const [data, setData] = useState<MediaUtilsAudioData | null>(null);
  useEffect(() => {
    let live = true;
    void load(src).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [src]);
  if (!data || seconds <= 0 || width < 8) return null;
  const n = Math.max(4, Math.min(400, Math.floor(width / 3)));
  const start = Math.max(0, Math.min(offset, data.durationInSeconds));
  const span = Math.max(0.05, Math.min(seconds, data.durationInSeconds - start));
  const bars = getWaveformPortion({ audioData: data, startTimeInSeconds: start, durationInSeconds: span, numberOfSamples: n });
  const shown = (span / seconds) * 100;
  return (
    <svg aria-hidden viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" className={`pointer-events-none absolute inset-y-1 left-0 h-[calc(100%-8px)] ${className ?? ""}`} style={{ width: `${shown}%` }}>
      {bars.map((b) => {
        const h = Math.max(4, Math.min(100, b.amplitude * 100));
        return <rect key={b.index} x={b.index + 0.15} width={0.7} y={(100 - h) / 2} height={h} rx={0.3} fill="currentColor" />;
      })}
    </svg>
  );
}

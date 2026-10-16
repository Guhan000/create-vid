import type { MusicTrack } from "./catalog";
import type { ProductionPlan } from "../video-script/production-plan";

export type MusicCompositionPlan = {
  chunks: {
    text: string;
    duration_ms: number;
    positive_styles: string[];
    negative_styles: string[];
    context_adherence: "high";
  }[];
};

export type MusicPalette = {
  genre?: string;
  instruments?: string[];
  culturalProfile?: string;
  percussion?: "none" | "light" | "strong";
  brightness?: "dark" | "neutral" | "bright";
  loopable?: boolean;
  bpm?: number;
};

export function parseMusicPalette(raw: unknown): MusicPalette {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Invalid music palette.");
  const palette = raw as MusicPalette;
  const allowed = new Set([
    "genre",
    "instruments",
    "culturalProfile",
    "percussion",
    "brightness",
    "loopable",
    "bpm",
  ]);
  if (Object.keys(raw).some((key) => !allowed.has(key)))
    throw new Error("Unknown music palette field.");
  for (const text of [palette.genre, palette.culturalProfile]) {
    if (text !== undefined && (typeof text !== "string" || text.length > 160))
      throw new Error("Invalid music palette text.");
  }
  if (
    palette.instruments !== undefined &&
    (!Array.isArray(palette.instruments) ||
      palette.instruments.length > 8 ||
      palette.instruments.some((v) => typeof v !== "string" || v.length > 80))
  )
    throw new Error("Invalid instruments.");
  if (
    palette.bpm !== undefined &&
    (!Number.isFinite(palette.bpm) || palette.bpm < 40 || palette.bpm > 200)
  )
    throw new Error("Invalid BPM.");
  if (
    palette.percussion !== undefined &&
    !["none", "light", "strong"].includes(palette.percussion)
  )
    throw new Error("Invalid percussion.");
  if (
    palette.brightness !== undefined &&
    !["dark", "neutral", "bright"].includes(palette.brightness)
  )
    throw new Error("Invalid brightness.");
  if (palette.loopable !== undefined && typeof palette.loopable !== "boolean")
    throw new Error("Invalid loopability.");
  return palette;
}

/** Instrumental sections only: narration must never become lyrics in the music API. */
export function buildMusicCompositionPlan(params: {
  track: MusicTrack;
  durationSeconds: number;
  story?: ProductionPlan["story"];
  palette?: MusicPalette;
  beatTimings?: { purpose: string; startSeconds: number }[];
}): MusicCompositionPlan {
  const durationMs = Math.round(params.durationSeconds * 1000);
  if (!Number.isFinite(durationMs) || durationMs < 3000 || durationMs > 120000)
    throw new Error("Story music must be 3–120 seconds.");
  const p = parseMusicPalette(params.palette ?? {});
  const styles = [
    params.track.mood,
    params.track.description,
    ...params.track.tags,
    `${p.bpm ?? params.track.bpm} BPM`,
    "instrumental backing; space for narration",
    p.genre,
    p.culturalProfile
      ? `User-selected musical tradition: ${p.culturalProfile}`
      : undefined,
    ...(p.instruments ?? []),
    p.percussion ? `${p.percussion} percussion` : undefined,
    p.brightness,
    params.story?.musicProfile?.slice(0, 300),
  ].filter((v): v is string => Boolean(v));
  // Never infer instruments or cultural stereotypes from a language code.
  const sections =
    durationMs < 15000
      ? [["Story bed", "sparse motif, gentle rise and resolution", 1] as const]
      : ([
          ["Hook", "memorable restrained motif", 0.12],
          ["Setup", "low density, quiet accompaniment", 0.28],
          [
            "Escalation",
            "gradual rhythmic build, preserve narration clarity",
            0.3,
          ],
          ["Reveal", "subtle harmonic shift, no overpowering impact", 0.18],
          [
            "Ending",
            p.loopable
              ? "resolve to opening motif for seamless loop"
              : "gentle resolution and tail fade",
            0.12,
          ],
        ] as const);
  let remaining = durationMs;
  const cuePatterns = [
    /hook|intro/i,
    /setup|context/i,
    /escalat|build|conflict/i,
    /reveal|payoff|climax/i,
    /ending|resolution|call.to.action|outro/i,
  ];
  return {
    chunks: sections.map(([name, direction, fraction], i) => {
      const slotsAfter = sections.length - i - 1;
      const nextCue =
        sections.length === 5
          ? params.beatTimings?.find(
              (beat) =>
                cuePatterns[i + 1]?.test(beat.purpose) &&
                Number.isFinite(beat.startSeconds) &&
                beat.startSeconds * 1000 > durationMs - remaining,
            )
          : undefined;
      const requestedLength = nextCue
        ? Math.round(nextCue.startSeconds * 1000) - (durationMs - remaining)
        : Math.round(durationMs * fraction);
      const length =
        slotsAfter === 0
          ? remaining
          : Math.max(
              3000,
              Math.min(requestedLength, remaining - slotsAfter * 3000),
            );
      remaining -= length;
      return {
        text: `[${name}]`,
        duration_ms: length,
        positive_styles: [...styles, direction],
        negative_styles: [
          "vocals",
          "lyrics",
          "singing",
          "spoken words",
          "overpowering bass",
        ],
        context_adherence: "high",
      };
    }),
  };
}

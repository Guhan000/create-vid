/**
 * EpisodePlan: the one contract between the planner (A3), the engine, the
 * Plan screen and later the editor (docs/studio/r1a-engine-plan.md §3.1).
 * Stored as JSON on studio_episodes.plan. `parseEpisodePlan` is the only way
 * in: it checks every field the engine relies on and throws PlanError.
 */
import { VIDEO_MODELS } from "@/lib/providers/catalog";
import type { Aspect, VideoMode, VideoModelId } from "@/lib/providers/types";

export type EngineTier = "good" | "better" | "best";
export type BeatSource = "ai_video" | "stock" | "template" | "still";

export type PlanOverlay = {
  kind: "phone" | "chat" | "counter" | "title" | "lower_third" | "caption_card";
  text: string;
  /** Seconds from the beat's start. */
  at: number;
  until: number;
};

export type PlanBeat = {
  id: string;
  seconds: number;
  source: BeatSource;
  /** ai_video only. */
  mode?: VideoMode;
  /** Cuts inside the beat are written into the prompt. References: {{image:1}} etc. */
  prompt: string;
  castIds: string[];
  placeId?: string;
  dialogue: { speaker: string; text: string; language?: string }[];
  narration?: string;
  overlays: PlanOverlay[];
  /** R2 keys (studio/…) or https URLs. */
  refs?: { firstFrame?: string; lastFrame?: string; images?: string[]; videos?: string[]; audios?: string[] };
  /** Real person or franchise character (never routed to Loopling). */
  sensitive?: boolean;
  transitionOut?: string;
};

export type PlanCast = { id: string; name: string; look: string; sheetKey?: string; voice?: string };
export type PlanPlace = { id: string; look: string; plateKey?: string };

export type EpisodePlan = {
  version: 1;
  title: string;
  format: string;
  look: string;
  aspect: Aspect;
  language: string;
  targetSeconds: number;
  tier: EngineTier;
  /** A model inside the tier (Best: Seedance 2.5 Flash or 2.0 Fast). Default: the tier's first. */
  videoModel?: VideoModelId;
  captionStyle: string;
  musicMood?: string;
  endCard?: { text: string };
  cast: PlanCast[];
  places: PlanPlace[];
  beats: PlanBeat[];
};

/** Video model and resolution per tier; the first model is the default. */
export const ENGINE_TIERS: Record<EngineTier, { models: { id: VideoModelId; resolution: string }[] }> = {
  good: { models: [{ id: "pruna-p-video-2-pro", resolution: "768p" }] },
  better: { models: [{ id: "magi-2", resolution: "1080p" }] },
  best: {
    models: [
      { id: "seedance-2.5-flash", resolution: "720p" },
      { id: "seedance-2.0-fast", resolution: "720p" },
    ],
  },
};

export function tierModel(plan: Pick<EpisodePlan, "tier" | "videoModel">): { id: VideoModelId; resolution: string } {
  const models = ENGINE_TIERS[plan.tier].models;
  return models.find((m) => m.id === plan.videoModel) ?? models[0];
}

export class PlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanError";
  }
}

const ASPECTS: Aspect[] = ["9:16", "16:9", "1:1", "4:5", "3:4", "4:3", "21:9"];
const SOURCES: BeatSource[] = ["ai_video", "stock", "template", "still"];
const MODES: VideoMode[] = ["text", "frame", "refs"];
const OVERLAYS: PlanOverlay["kind"][] = ["phone", "chat", "counter", "title", "lower_third", "caption_card"];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, field: string, fallback?: string): string => {
  if (typeof v === "string") return v;
  if (fallback !== undefined && v === undefined) return fallback;
  throw new PlanError(`${field} must be text.`);
};
const strings = (v: unknown, field: string): string[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.some((s) => typeof s !== "string")) throw new PlanError(`${field} must be a list of text.`);
  return v as string[];
};
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], field: string, fallback?: T): T => {
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v === "string" && (allowed as readonly string[]).includes(v)) return v as T;
  throw new PlanError(`${field} must be one of ${allowed.join(", ")}.`);
};
const num = (v: unknown, field: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new PlanError(`${field} must be a number from ${min} to ${max}.`);
  return v;
};

function parseBeat(raw: unknown, i: number, castIds: Set<string>, model: VideoModelId): PlanBeat {
  const at = `beats[${i}]`;
  if (!isObj(raw)) throw new PlanError(`${at} must be an object.`);
  const source = oneOf(raw.source, SOURCES, `${at}.source`, "ai_video");
  const spec = VIDEO_MODELS[model];
  const seconds =
    source === "ai_video"
      ? Math.round(num(raw.seconds, `${at}.seconds`, spec.minSeconds, spec.maxSeconds))
      : num(raw.seconds, `${at}.seconds`, 0.5, 600);
  const beatCast = strings(raw.castIds, `${at}.castIds`);
  const unknown = beatCast.find((id) => !castIds.has(id));
  if (unknown) throw new PlanError(`${at} names cast member "${unknown}", who is not in the cast.`);
  const refsRaw = raw.refs === undefined ? undefined : raw.refs;
  if (refsRaw !== undefined && !isObj(refsRaw)) throw new PlanError(`${at}.refs must be an object.`);
  const refs = refsRaw && {
    ...(typeof refsRaw.firstFrame === "string" ? { firstFrame: refsRaw.firstFrame } : {}),
    ...(typeof refsRaw.lastFrame === "string" ? { lastFrame: refsRaw.lastFrame } : {}),
    images: strings(refsRaw.images, `${at}.refs.images`),
    videos: strings(refsRaw.videos, `${at}.refs.videos`),
    audios: strings(refsRaw.audios, `${at}.refs.audios`),
  };
  const dialogue = Array.isArray(raw.dialogue) ? raw.dialogue : raw.dialogue === undefined ? [] : null;
  if (!dialogue) throw new PlanError(`${at}.dialogue must be a list.`);
  const overlays = Array.isArray(raw.overlays) ? raw.overlays : raw.overlays === undefined ? [] : null;
  if (!overlays) throw new PlanError(`${at}.overlays must be a list.`);
  const id = text(raw.id, `${at}.id`);
  // Beat ids end up in R2 keys and render ids.
  if (!/^[a-z0-9_-]{1,32}$/i.test(id)) throw new PlanError(`${at}.id must be 1–32 letters, digits, - or _.`);
  return {
    id,
    seconds,
    source,
    ...(source === "ai_video" ? { mode: oneOf(raw.mode, MODES, `${at}.mode`, "text") } : {}),
    prompt: text(raw.prompt, `${at}.prompt`, ""),
    castIds: beatCast,
    ...(typeof raw.placeId === "string" ? { placeId: raw.placeId } : {}),
    dialogue: dialogue.map((d, j) => {
      if (!isObj(d)) throw new PlanError(`${at}.dialogue[${j}] must be an object.`);
      return {
        speaker: text(d.speaker, `${at}.dialogue[${j}].speaker`),
        text: text(d.text, `${at}.dialogue[${j}].text`),
        ...(typeof d.language === "string" ? { language: d.language } : {}),
      };
    }),
    ...(typeof raw.narration === "string" ? { narration: raw.narration } : {}),
    overlays: overlays.map((o, j) => {
      if (!isObj(o)) throw new PlanError(`${at}.overlays[${j}] must be an object.`);
      const from = num(o.at, `${at}.overlays[${j}].at`, 0, seconds);
      return {
        kind: oneOf(o.kind, OVERLAYS, `${at}.overlays[${j}].kind`),
        text: text(o.text, `${at}.overlays[${j}].text`),
        at: from,
        until: num(o.until, `${at}.overlays[${j}].until`, from, seconds),
      };
    }),
    ...(refs ? { refs } : {}),
    ...(raw.sensitive === true ? { sensitive: true } : {}),
    ...(typeof raw.transitionOut === "string" ? { transitionOut: raw.transitionOut } : {}),
  };
}

export function parseEpisodePlan(raw: unknown): EpisodePlan {
  if (!isObj(raw)) throw new PlanError("The plan must be an object.");
  if (raw.version !== 1) throw new PlanError("Unknown plan version.");
  const tier = oneOf(raw.tier, ["good", "better", "best"] as const, "tier");
  const videoModel = raw.videoModel === undefined ? undefined : (text(raw.videoModel, "videoModel") as VideoModelId);
  if (videoModel && !ENGINE_TIERS[tier].models.some((m) => m.id === videoModel)) {
    throw new PlanError(`${videoModel} is not a ${tier} model.`);
  }
  const model = tierModel({ tier, videoModel }).id;
  if (!Array.isArray(raw.cast) || !Array.isArray(raw.places) || !Array.isArray(raw.beats)) {
    throw new PlanError("cast, places and beats must be lists.");
  }
  const cast: PlanCast[] = raw.cast.map((c, i) => {
    if (!isObj(c)) throw new PlanError(`cast[${i}] must be an object.`);
    return {
      id: text(c.id, `cast[${i}].id`),
      name: text(c.name, `cast[${i}].name`),
      look: text(c.look, `cast[${i}].look`, ""),
      ...(typeof c.sheetKey === "string" ? { sheetKey: c.sheetKey } : {}),
      ...(typeof c.voice === "string" ? { voice: c.voice } : {}),
    };
  });
  const castIds = new Set(cast.map((c) => c.id));
  const places: PlanPlace[] = raw.places.map((p, i) => {
    if (!isObj(p)) throw new PlanError(`places[${i}] must be an object.`);
    return { id: text(p.id, `places[${i}].id`), look: text(p.look, `places[${i}].look`, ""), ...(typeof p.plateKey === "string" ? { plateKey: p.plateKey } : {}) };
  });
  const beats = raw.beats.map((b, i) => parseBeat(b, i, castIds, model));
  if (!beats.length) throw new PlanError("The plan has no beats.");
  const ids = new Set(beats.map((b) => b.id));
  if (ids.size !== beats.length) throw new PlanError("Beat ids must be unique.");
  return {
    version: 1,
    title: text(raw.title, "title", ""),
    format: text(raw.format, "format", "clip"),
    look: text(raw.look, "look", "auto"),
    aspect: oneOf(raw.aspect, ASPECTS, "aspect"),
    language: text(raw.language, "language", "en"),
    targetSeconds: num(raw.targetSeconds, "targetSeconds", 5, 3600),
    tier,
    ...(videoModel ? { videoModel } : {}),
    captionStyle: text(raw.captionStyle, "captionStyle", "auto"),
    ...(typeof raw.musicMood === "string" ? { musicMood: raw.musicMood } : {}),
    ...(isObj(raw.endCard) && typeof raw.endCard.text === "string" ? { endCard: { text: raw.endCard.text } } : {}),
    cast,
    places,
    beats,
  };
}

import type { VideoScriptPack } from "./types";

export type ProductionPlan = {
  version: 1 | 2;
  locale: string;
  story: {
    audience: string; objective: string; hook: string; payoff: string; callToAction: string;
    tone: string; emotionArc: string; visualBible: string; narratorProfile: string;
    musicProfile: string; factsToVerify: string[];
  };
  beats: {
    sceneIndex: number; text: string; purpose: string; emotion: string;
    emphasis: string[]; pauseAfterMs: number; pronunciation: string[];
    estimatedDurationSeconds: number;
    pauseBeforeMs?: number;
    introducesSubject?: boolean;
    introducesLocation?: boolean;
  }[];
  shots: {
    index: number; beatIndex: number; anchorPhrase: string; estimatedDurationSeconds: number;
    sourcePreference: "image" | "video" | "stock" | "overlay";
    subject: string; action: string; location: string; camera: string; motion: string;
    continuity: string; focalPoint: string; imagePrompt: string; videoPrompt: string;
    transitionIntent: "cut" | "match_cut" | "dissolve"; negativePrompt: string;
    motionIntensity?: number;
    focalCoordinates?: { x: number; y: number };
    estimatedStartSeconds?: number;
    estimatedEndSeconds?: number;
    stockSearchQuery?: string;
    localizedStockSearchQuery?: string;
  }[];
};

type Schema = {
  type: "object" | "array" | "string" | "number" | "integer" | "boolean";
  properties?: Record<string, Schema>; items?: Schema; enum?: readonly (string | number)[];
  required?: string[]; additionalProperties?: false;
};
const string: Schema = { type: "string" };
const number: Schema = { type: "number" };
const integer: Schema = { type: "integer" };
const strings: Schema = { type: "array", items: string };
function object(properties: Record<string, Schema>): Schema {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}
const legacyProductionPlanSchema = object({
  version: { type: "integer", enum: [1] }, locale: string,
  story: object({ audience: string, objective: string, hook: string, payoff: string,
    callToAction: string, tone: string, emotionArc: string, visualBible: string,
    narratorProfile: string, musicProfile: string, factsToVerify: strings }),
  beats: { type: "array", items: object({ sceneIndex: integer, text: string, purpose: string,
    emotion: string, emphasis: strings, pauseAfterMs: number, pronunciation: strings,
    estimatedDurationSeconds: number }) },
  shots: { type: "array", items: object({ index: integer, beatIndex: integer,
    anchorPhrase: string, estimatedDurationSeconds: number,
    sourcePreference: { type: "string", enum: ["image", "video", "stock"] },
    subject: string, action: string, location: string, camera: string, motion: string,
    continuity: string, focalPoint: string, imagePrompt: string, videoPrompt: string,
    transitionIntent: { type: "string", enum: ["cut", "match_cut", "dissolve"] }, negativePrompt: string }) },
});

// v1 remains readable; new requests use the complete v2 contract.
export const productionPlanSchema = object({
  ...legacyProductionPlanSchema.properties!,
  version: { type: "integer", enum: [2] },
  beats: { type: "array", items: object({
    ...legacyProductionPlanSchema.properties!.beats.items!.properties!,
    pauseBeforeMs: number, introducesSubject: { type: "boolean" }, introducesLocation: { type: "boolean" },
  }) },
  shots: { type: "array", items: object({
    ...legacyProductionPlanSchema.properties!.shots.items!.properties!,
    sourcePreference: { type: "string", enum: ["image", "video", "stock", "overlay"] },
    motionIntensity: number, focalCoordinates: object({ x: number, y: number }),
    estimatedStartSeconds: number, estimatedEndSeconds: number,
    stockSearchQuery: string, localizedStockSearchQuery: string,
  }) },
});

function assertShape(value: unknown, schema: Schema, path = "plan"): void {
  const fail = () => { throw new Error(`Invalid production plan at ${path}.`); };
  if (schema.enum && !schema.enum.includes(value as string | number)) fail();
  if (schema.type === "object") {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return fail();
    const record = value as Record<string, unknown>;
    const properties = schema.properties!;
    if (Object.keys(record).some((key) => !(key in properties))) fail();
    for (const [key, child] of Object.entries(properties)) assertShape(record[key], child, `${path}.${key}`);
  } else if (schema.type === "array") {
    if (!Array.isArray(value) || value.length > 100) return fail();
    value.forEach((item, index) => assertShape(item, schema.items!, `${path}[${index}]`));
  } else if (schema.type === "string") {
    if (typeof value !== "string" || !value.trim() || value.length > 5000) fail();
  } else if (schema.type === "boolean") {
    if (typeof value !== "boolean") fail();
  } else if (typeof value !== "number" || !Number.isFinite(value) || (schema.type === "integer" && !Number.isInteger(value))) fail();
}

// Bounded by edit pacing (hook <=2s, ordinary 2.5–5s): the minimum count must
// be able to fill the narration (+15% drift) and the maximum must fit inside it.
export const SHOT_RANGES = { 30: [8, 12], 60: [15, 20], 90: [21, 28] } as const;

export function parseStoryOutline(raw: unknown): ProductionPlan["story"] {
  assertShape(raw, productionPlanSchema.properties!.story, "story");
  return raw as ProductionPlan["story"];
}

/** Estimates are editorial intent, never authoritative audio timestamps. */
export function parseProductionPlan(raw: unknown, script: VideoScriptPack, duration: 30 | 60 | 90, locale: string): ProductionPlan {
  const version = (raw as { version?: unknown } | null)?.version;
  assertShape(raw, version === 1 ? legacyProductionPlanSchema : productionPlanSchema);
  const plan = raw as ProductionPlan;
  if (plan.locale !== locale) throw new Error("Production plan locale does not match narration.");
  if (plan.beats.length !== script.scenes.length) throw new Error("Plan must cover every narration beat.");
  plan.beats.forEach((beat, i) => {
    const scene = script.scenes[i];
    if (beat.sceneIndex !== scene.index || beat.text !== scene.voiceover) throw new Error("Plan changed the approved narration.");
    if (beat.estimatedDurationSeconds <= 0 || beat.pauseAfterMs < 0 || beat.pauseAfterMs > 1000) throw new Error("Invalid beat timing estimate.");
    if (beat.emphasis.some((phrase) => !beat.text.includes(phrase))) throw new Error("Emphasis must quote narration.");
    if (plan.version === 2 && (beat.pauseBeforeMs! < 0 || beat.pauseBeforeMs! > 1000)) throw new Error("Invalid pause-before guidance.");
  });
  if (plan.beats.at(-1)?.pauseAfterMs !== 0) throw new Error("Final beat cannot have a trailing pause.");
  const [min, max] = SHOT_RANGES[duration];
  if (plan.shots.length < min || plan.shots.length > max) throw new Error("Shot count is outside the duration budget.");
  let previousBeat = 1;
  let previousAnchorEnd = 0;
  plan.shots.forEach((shot, i) => {
    const beat = plan.beats[shot.beatIndex - 1];
    if (shot.index !== i + 1 || !beat || shot.beatIndex < previousBeat) throw new Error("Invalid shot order or beat reference.");
    if (shot.beatIndex !== previousBeat) previousAnchorEnd = 0;
    const anchorStart = beat.text.indexOf(shot.anchorPhrase, previousAnchorEnd);
    if (anchorStart < 0) throw new Error("Shot anchors must occur in narration order.");
    previousAnchorEnd = anchorStart + shot.anchorPhrase.length;
    previousBeat = shot.beatIndex;
    if (shot.estimatedDurationSeconds <= 0 || shot.estimatedDurationSeconds > duration) throw new Error("Invalid shot duration estimate.");
    if (plan.version === 2) {
      if (shot.motionIntensity! < 0 || shot.motionIntensity! > 1
        || Object.values(shot.focalCoordinates!).some((v) => v < 0 || v > 1)) throw new Error("Invalid shot motion/focal point.");
      const expectedStart = plan.shots.slice(0, i).reduce((sum, s) => sum + s.estimatedDurationSeconds, 0);
      if (Math.abs(shot.estimatedStartSeconds! - expectedStart) > 0.25
        || Math.abs(shot.estimatedEndSeconds! - expectedStart - shot.estimatedDurationSeconds) > 0.25) throw new Error("Invalid shot estimate window.");
    }
  });
  for (const beat of plan.beats) {
    const shots = plan.shots.filter((shot) => shot.beatIndex === beat.sceneIndex);
    const total = shots.reduce((sum, shot) => sum + shot.estimatedDurationSeconds, 0);
    if (!shots.length || Math.abs(total - beat.estimatedDurationSeconds) > 0.25) throw new Error("Shot estimates must cover their beat duration.");
  }
  const total = plan.beats.reduce((sum, beat) => sum + beat.estimatedDurationSeconds, 0);
  if (Math.abs(total - duration) > 0.5) throw new Error("Beat estimates must cover the selected runtime.");
  return plan;
}

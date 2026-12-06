/**
 * EpisodePlan: the one contract between the planner (A3), the engine, the
 * Plan screen and later the editor (docs/studio/r1a-engine-plan.md §3.1).
 * Stored as JSON on studio_episodes.plan. `parseEpisodePlan` is the only way
 * in: it checks every field the engine relies on and throws PlanError.
 */
import { VIDEO_MODELS } from "@/lib/providers/catalog";
import type { Aspect, VideoMode, VideoModelId } from "@/lib/providers/types";
import { BOLD_COLORS, checkTemplate, TEMPLATE_THEMES, type BoldColor, type PlanTemplate, type TemplateTheme } from "./templates";

export type EngineTier = "good" | "better" | "best";
export type BeatSource = "ai_video" | "stock" | "template" | "still";
/** How an animated still moves (R2a · A2). Parallax needs a cut-out of the subject; without one it is a push-in. */
export type StillMotion = "push-in" | "pull-out" | "pan-left" | "pan-right" | "parallax";
export const STILL_MOTIONS: StillMotion[] = ["push-in", "pull-out", "pan-left", "pan-right", "parallax"];

/**
 * A stock clip (R2a · A3): what to search for, and once found, the copy in
 * R2 and where it came from. `key` is set by the engine.
 */
export type PlanStock = {
  query: string;
  orientation?: "portrait" | "landscape" | "square";
  key?: string;
  /** The stock clip's own length (a shorter clip loops to fill the beat). */
  seconds?: number;
  provider?: string;
  /** "provider:id", so one video doesn't use the same stock clip twice. */
  clipId?: string;
  sourceUrl?: string;
  author?: string;
};

export type PlanOverlay = {
  kind: "phone" | "chat" | "counter" | "title" | "lower_third" | "caption_card";
  text: string;
  /** Seconds from the beat's start. */
  at: number;
  until: number;
};

/** One camera shot inside a beat; cuts between shots happen inside the clip. Seconds from the beat's start. */
export type PlanShot = {
  at: number;
  until: number;
  /** wide shot, medium close-up, over-the-shoulder… */
  framing: string;
  /** One move with an end point ("slow push-in to her eyes"), or "locked-off". */
  camera: string;
  /** What visibly happens, in filmable speed. */
  action: string;
};

export type PlanLine = {
  /** A cast id, or a name when the speaker isn't in the cast. */
  speaker: string;
  text: string;
  language?: string;
  /** Emotion and manner ("whispered, terrified"). */
  delivery?: string;
  /** Index of the shot it is spoken in. */
  shot?: number;
};

/** The first frame of a beat as a structured still (FLUX.2 JSON prompt shape). */
export type FrameSpec = {
  scene: string;
  subjects: { castId?: string; description: string; pose?: string; expression?: string; position?: string }[];
  lighting?: string;
  palette?: string;
  mood?: string;
  background?: string;
  composition?: string;
  camera?: { angle?: string; lens?: string; focus?: string };
};

export type PlanBeat = {
  id: string;
  seconds: number;
  source: BeatSource;
  /** ai_video only. */
  mode?: VideoMode;
  /**
   * The text sent to the video model, written in that model's syntax by
   * lib/engine/prompting.ts from shots/dialogue/sound. References: {{image:1}} etc.
   */
  prompt: string;
  /** One line for people ("Mia finds the note"). */
  summary?: string;
  shots?: PlanShot[];
  /** Ambience and effects in the clip (no music: the music bed is added in assembly). */
  sound?: string;
  frame?: FrameSpec;
  castIds: string[];
  placeId?: string;
  dialogue: PlanLine[];
  narration?: string;
  overlays: PlanOverlay[];
  /** template beats (R2a · A1): the graphic and its words and numbers. Older plans have none (a title card from the overlay). */
  template?: PlanTemplate;
  /** still beats: the camera move Remotion draws over the image. */
  motion?: StillMotion;
  /** stock beats: the search and, once found, the clip. */
  stock?: PlanStock;
  /**
   * R2 keys (studio/…) or https URLs. A still beat's image is `firstFrame`
   * and its subject cut-out (parallax) is `cutout`.
   */
  refs?: { firstFrame?: string; lastFrame?: string; images?: string[]; videos?: string[]; audios?: string[]; cutout?: string };
  /** Real person or franchise character (never routed to Loopling). */
  sensitive?: boolean;
  transitionOut?: string;
  /** Where everyone is at the clip's first and last second, so clips follow on from each other. */
  continuity?: { startsFrom?: string; endsOn?: string; /** Same place and moment as the clip before: may start from its last frame. */ chain?: boolean };
};

export type PlanCast = {
  id: string;
  name: string;
  look: string;
  /** Older plans: one reference image (read as the headshot). */
  sheetKey?: string;
  /** A voice description ("warm low female voice"), or "native". */
  voice?: string;
  /**
   * Reference images, R2 keys (A4): the user's photo if any, then a headshot
   * and a full-body image made once and reused in later runs and episodes.
   */
  refs?: { photo?: string; headshot?: string; fullBody?: string };
  /** The ElevenLabs voice chosen for this character. */
  voiceId?: string;
  /** A short sample of that voice (R2 key), given to the video model as an audio reference. */
  voiceSample?: string;
  voiceSampleSeconds?: number;
  /** R3: the saved character (studio_cast id) this one is, when cast from the library. */
  savedId?: string;
};

/** How a character's voice stays the same across clips (lab compares a and b, plan §5.4). */
export type VoiceLock = "reference" | "convert" | "off";
/** How faces stay the same: reference images in every clip, or a first frame drawn from them. */
export type Consistency = "refs" | "frame";

export type PlanNarration = {
  voice: "none" | "narrator";
  person?: "first" | "second" | "third";
  pronoun?: "he" | "she" | "they";
  /** The narrator's voice (gender, age, timbre, pace), for TTS. */
  voiceStyle?: string;
  /** The cast member who narrates in first person, if any. */
  castId?: string;
  /** The ElevenLabs voice (A4). */
  voiceId?: string;
};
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
  /** The graphics' theme, one for the whole video (R2a · A1). */
  graphics?: { theme: TemplateTheme; color?: BoldColor };
  narration?: PlanNarration;
  /** The planner's story notes, shown on the Plan screen. */
  story?: { logline?: string; hook?: string; ending?: string };
  /** What was kept from the user's own words, and anything to check. */
  notes?: string[];
  /** Default: "reference" where the model takes audio references, else "off". */
  voiceLock?: VoiceLock;
  /** Default: "refs" where the model has a reference mode (not Pruna), else "frame". */
  consistency?: Consistency;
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

function continuityOf(raw: unknown): PlanBeat["continuity"] | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const pick = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 500) : undefined);
  const startsFrom = pick(o.startsFrom);
  const endsOn = pick(o.endsOn);
  const chain = o.chain === true;
  return startsFrom || endsOn || chain ? { ...(startsFrom ? { startsFrom } : {}), ...(endsOn ? { endsOn } : {}), ...(chain ? { chain } : {}) } : undefined;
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
const ORIENTATIONS = ["portrait", "landscape", "square"] as const;

/** A stock beat's search; a missing or empty query is filled from the clip's words by the engine. */
function parseStock(raw: unknown): PlanStock | undefined {
  if (!isObj(raw)) return undefined;
  const query = typeof raw.query === "string" ? raw.query.replace(/\s+/g, " ").trim().slice(0, 100) : "";
  const seconds = typeof raw.seconds === "number" && Number.isFinite(raw.seconds) && raw.seconds > 0 ? raw.seconds : undefined;
  return {
    query,
    ...((ORIENTATIONS as readonly unknown[]).includes(raw.orientation) ? { orientation: raw.orientation as PlanStock["orientation"] } : {}),
    ...(typeof raw.key === "string" && raw.key ? { key: raw.key } : {}),
    ...(seconds ? { seconds } : {}),
    ...(typeof raw.provider === "string" && raw.provider ? { provider: raw.provider } : {}),
    ...(typeof raw.clipId === "string" && raw.clipId ? { clipId: raw.clipId } : {}),
    ...(typeof raw.sourceUrl === "string" && raw.sourceUrl ? { sourceUrl: raw.sourceUrl } : {}),
    ...(typeof raw.author === "string" && raw.author ? { author: raw.author } : {}),
  };
}

const num = (v: unknown, field: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new PlanError(`${field} must be a number from ${min} to ${max}.`);
  return v;
};

/** A template beat's graphic: checked against the catalog; a bad one becomes a title card with a note. */
function parseTemplate(raw: Obj, i: number, notes: string[]): { template?: PlanTemplate; theme?: TemplateTheme } {
  if (raw.template === undefined) return {};
  const checked = checkTemplate(raw.template);
  if (checked.ok) {
    const { theme, ...template } = checked.template;
    return { template: template as PlanTemplate, ...(theme ? { theme } : {}) };
  }
  const fallback = (typeof raw.summary === "string" && raw.summary.trim()) || (typeof raw.narration === "string" && raw.narration.trim()) || "";
  const text = fallback.replace(/\s+/g, " ").trim().slice(0, 80) || "…";
  notes.push(`Clip ${i + 1} became a title card: ${checked.reason}.`);
  return { template: { id: "title", props: { text } } };
}

function parseBeat(raw: unknown, i: number, castIds: Set<string>, model: VideoModelId, notes: string[] = [], themes: TemplateTheme[] = []): PlanBeat {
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
    ...(typeof refsRaw.cutout === "string" ? { cutout: refsRaw.cutout } : {}),
    images: strings(refsRaw.images, `${at}.refs.images`),
    videos: strings(refsRaw.videos, `${at}.refs.videos`),
    audios: strings(refsRaw.audios, `${at}.refs.audios`),
  };
  const dialogue = Array.isArray(raw.dialogue) ? raw.dialogue : raw.dialogue === undefined ? [] : null;
  if (!dialogue) throw new PlanError(`${at}.dialogue must be a list.`);
  const overlays = Array.isArray(raw.overlays) ? raw.overlays : raw.overlays === undefined ? [] : null;
  if (!overlays) throw new PlanError(`${at}.overlays must be a list.`);
  let shots: PlanShot[] | undefined;
  if (raw.shots !== undefined) {
    if (!Array.isArray(raw.shots) || !raw.shots.length) throw new PlanError(`${at}.shots must be a non-empty list.`);
    let last = 0;
    shots = raw.shots.map((sh, j) => {
      if (!isObj(sh)) throw new PlanError(`${at}.shots[${j}] must be an object.`);
      const from = num(sh.at, `${at}.shots[${j}].at`, last, seconds);
      if (from !== last) throw new PlanError(`${at}.shots must follow each other without gaps.`);
      const until = num(sh.until, `${at}.shots[${j}].until`, from, seconds);
      if (until <= from) throw new PlanError(`${at}.shots[${j}] must last longer than 0 s.`);
      last = until;
      return { at: from, until, framing: text(sh.framing, `${at}.shots[${j}].framing`, ""), camera: text(sh.camera, `${at}.shots[${j}].camera`, ""), action: text(sh.action, `${at}.shots[${j}].action`) };
    });
    if (Math.abs(last - seconds) > 0.01) throw new PlanError(`${at}.shots must end at ${seconds} s.`);
  }
  const id = text(raw.id, `${at}.id`);
  const graphic = source === "template" ? parseTemplate(raw, i, notes) : {};
  if (graphic.theme) themes.push(graphic.theme);
  // Beat ids end up in R2 keys and render ids.
  if (!/^[a-z0-9_-]{1,32}$/i.test(id)) throw new PlanError(`${at}.id must be 1–32 letters, digits, - or _.`);
  return {
    id,
    seconds,
    source,
    ...(source === "ai_video" ? { mode: oneOf(raw.mode, MODES, `${at}.mode`, "text") } : {}),
    ...(source === "still" ? { motion: STILL_MOTIONS.includes(raw.motion as StillMotion) ? (raw.motion as StillMotion) : "push-in" } : {}),
    ...(source === "stock" ? { stock: parseStock(raw.stock) ?? { query: "" } } : {}),
    prompt: text(raw.prompt, `${at}.prompt`, ""),
    castIds: beatCast,
    ...(typeof raw.placeId === "string" ? { placeId: raw.placeId } : {}),
    ...(typeof raw.summary === "string" ? { summary: raw.summary } : {}),
    ...(shots ? { shots } : {}),
    ...(typeof raw.sound === "string" ? { sound: raw.sound } : {}),
    ...(isObj(raw.frame) && typeof raw.frame.scene === "string" ? { frame: parseFrame(raw.frame) } : {}),
    dialogue: dialogue.map((d, j) => {
      if (!isObj(d)) throw new PlanError(`${at}.dialogue[${j}] must be an object.`);
      return {
        speaker: text(d.speaker, `${at}.dialogue[${j}].speaker`),
        text: text(d.text, `${at}.dialogue[${j}].text`),
        ...(typeof d.language === "string" ? { language: d.language } : {}),
        ...(typeof d.delivery === "string" ? { delivery: d.delivery } : {}),
        ...(Number.isInteger(d.shot) && shots && (d.shot as number) >= 0 && (d.shot as number) < shots.length ? { shot: d.shot as number } : {}),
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
    ...(graphic.template ? { template: graphic.template } : {}),
    ...(refs ? { refs } : {}),
    ...(raw.sensitive === true ? { sensitive: true } : {}),
    ...(typeof raw.transitionOut === "string" ? { transitionOut: raw.transitionOut } : {}),
    ...(continuityOf(raw.continuity) ? { continuity: continuityOf(raw.continuity) } : {}),
  };
}

const strOr = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const pickStrings = <K extends string>(o: Obj, keys: K[]): Partial<Record<K, string>> =>
  Object.fromEntries(keys.flatMap((k) => (strOr(o[k]) ? [[k, o[k] as string]] : []))) as Partial<Record<K, string>>;

function parseFrame(f: Obj): FrameSpec {
  const subjects = Array.isArray(f.subjects) ? f.subjects.filter(isObj) : [];
  const cam = isObj(f.camera) ? f.camera : {};
  const pick = (o: Obj, keys: string[]) => Object.fromEntries(keys.flatMap((k) => (strOr(o[k]) ? [[k, o[k] as string]] : [])));
  return {
    scene: f.scene as string,
    subjects: subjects.filter((x) => typeof x.description === "string").map((x) => ({ description: x.description as string, ...pick(x, ["castId", "pose", "expression", "position"]) })),
    ...pick(f, ["lighting", "palette", "mood", "background", "composition"]),
    ...(Object.keys(pick(cam, ["angle", "lens", "focus"])).length ? { camera: pick(cam, ["angle", "lens", "focus"]) } : {}),
  };
}

function parseNarration(n: unknown): PlanNarration | undefined {
  if (!isObj(n)) return undefined;
  const voice = oneOf(n.voice, ["none", "narrator"] as const, "narration.voice");
  return {
    voice,
    ...(n.person !== undefined ? { person: oneOf(n.person, ["first", "second", "third"] as const, "narration.person") } : {}),
    ...(n.pronoun !== undefined ? { pronoun: oneOf(n.pronoun, ["he", "she", "they"] as const, "narration.pronoun") } : {}),
    ...(strOr(n.voiceStyle) ? { voiceStyle: n.voiceStyle as string } : {}),
    ...(strOr(n.castId) ? { castId: n.castId as string } : {}),
    ...(strOr(n.voiceId) ? { voiceId: n.voiceId as string } : {}),
  };
}

/** One theme per video: the plan's, else the first a template asked for. */
function parseGraphics(raw: unknown, fromBeat: TemplateTheme | undefined): EpisodePlan["graphics"] | undefined {
  const o = isObj(raw) ? raw : {};
  const theme = TEMPLATE_THEMES.includes(o.theme as TemplateTheme) ? (o.theme as TemplateTheme) : fromBeat;
  if (!theme) return undefined;
  const color = typeof o.color === "string" && o.color in BOLD_COLORS ? (o.color as BoldColor) : undefined;
  return { theme, ...(theme === "bold" ? { color: color ?? "blue" } : {}) };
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
      ...(isObj(c.refs) && Object.keys(pickStrings(c.refs, ["photo", "headshot", "fullBody"])).length ? { refs: pickStrings(c.refs, ["photo", "headshot", "fullBody"]) } : {}),
      ...(strOr(c.voiceId) ? { voiceId: c.voiceId as string } : {}),
      ...(strOr(c.voiceSample) ? { voiceSample: c.voiceSample as string } : {}),
      ...(typeof c.voiceSampleSeconds === "number" && c.voiceSampleSeconds > 0 ? { voiceSampleSeconds: c.voiceSampleSeconds } : {}),
      ...(typeof c.savedId === "string" && /^[0-9a-f-]{36}$/i.test(c.savedId) ? { savedId: c.savedId } : {}),
    };
  });
  const castIds = new Set(cast.map((c) => c.id));
  const places: PlanPlace[] = raw.places.map((p, i) => {
    if (!isObj(p)) throw new PlanError(`places[${i}] must be an object.`);
    return { id: text(p.id, `places[${i}].id`), look: text(p.look, `places[${i}].look`, ""), ...(typeof p.plateKey === "string" ? { plateKey: p.plateKey } : {}) };
  });
  const planNotes = Array.isArray(raw.notes) ? strings(raw.notes, "notes") : undefined;
  const newNotes: string[] = [];
  const themes: TemplateTheme[] = [];
  const beats = raw.beats.map((b, i) => parseBeat(b, i, castIds, model, newNotes, themes));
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
    ...(parseGraphics(raw.graphics, themes[0]) ? { graphics: parseGraphics(raw.graphics, themes[0]) } : {}),
    ...(parseNarration(raw.narration) ? { narration: parseNarration(raw.narration) } : {}),
    ...(isObj(raw.story) ? { story: { ...(strOr(raw.story.logline) ? { logline: raw.story.logline as string } : {}), ...(strOr(raw.story.hook) ? { hook: raw.story.hook as string } : {}), ...(strOr(raw.story.ending) ? { ending: raw.story.ending as string } : {}) } } : {}),
    ...(planNotes || newNotes.length ? { notes: [...(planNotes ?? []), ...newNotes.filter((n) => !planNotes?.includes(n))] } : {}),
    ...(raw.voiceLock !== undefined ? { voiceLock: oneOf(raw.voiceLock, ["reference", "convert", "off"] as const, "voiceLock") } : {}),
    ...(raw.consistency !== undefined ? { consistency: oneOf(raw.consistency, ["refs", "frame"] as const, "consistency") } : {}),
    cast,
    places,
    beats,
  };
}

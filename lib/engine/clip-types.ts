/**
 * Which kind of clip each part of a video is (R2a · A4, D3). Pure; tested.
 *
 * - The user's Visuals choice wins: AI video, Animated stills, or
 *   Graphics & stock. On Auto the format decides the mix:
 *   Drama and Clip: AI video. Narrated: stills and AI video, with graphics
 *   for lists and numbers. Explainer: stock and graphics. Motion graphics:
 *   graphics only. Auto, Episode and Long film: any.
 * - Someone speaking a line on screen is always AI video: stills, stock and
 *   graphics carry narration only.
 * - Stock never shows the cast (it is someone else's footage): a stock
 *   pick with cast in it becomes a still where stills are allowed.
 * - "mixed" (R7 · L-D5, a long story film on Auto): stills for the calm
 *   moments, AI video for action and spoken lines.
 */
import type { StillMotion } from "./plan";
import type { PlanTemplate } from "./templates";

export type ClipType = "ai_video" | "still" | "stock" | "graphic";
export const CLIP_TYPES: ClipType[] = ["ai_video", "still", "stock", "graphic"];
export type Visuals = "auto" | "ai_video" | "stills" | "graphics" | "mixed";
export const VISUALS: Visuals[] = ["auto", "ai_video", "stills", "graphics", "mixed"];

/** The clip types allowed, the usual one first. */
export function allowedTypes(format: string, visuals: string = "auto"): ClipType[] {
  if (visuals === "ai_video") return ["ai_video"];
  if (visuals === "stills") return ["still"];
  if (visuals === "graphics") return ["stock", "graphic"];
  if (visuals === "mixed") return ["still", "ai_video"];
  switch (format) {
    case "drama":
    case "clip":
      return ["ai_video"];
    case "narrated":
      return ["still", "ai_video", "graphic"];
    case "explainer":
      return ["stock", "graphic"];
    case "motion":
      return ["graphic"];
    default:
      return ["ai_video", "still", "stock", "graphic"];
  }
}

/** The type when the planner gave none (or one not allowed): the format's usual rhythm. */
export function defaultType(format: string, visuals: string, index: number): ClipType {
  const allowed = allowedTypes(format, visuals);
  if (allowed.length === 1) return allowed[0];
  if (allowed[0] === "still" && allowed.includes("ai_video")) return index % 3 === 0 ? "ai_video" : "still";
  if (allowed[0] === "stock" && allowed.includes("graphic")) return index === 0 || index % 2 === 0 ? "graphic" : "stock";
  return allowed[0];
}

export type ClipTypeContext = { format: string; visuals?: string; index: number; hasDialogue: boolean; hasCast: boolean };

export function settleClipType(want: unknown, ctx: ClipTypeContext): ClipType {
  if (ctx.hasDialogue) return "ai_video";
  const visuals = ctx.visuals ?? "auto";
  const allowed = allowedTypes(ctx.format, visuals);
  let type = CLIP_TYPES.includes(want as ClipType) && allowed.includes(want as ClipType) ? (want as ClipType) : defaultType(ctx.format, visuals, ctx.index);
  if (type === "stock" && ctx.hasCast && allowed.includes("still")) type = "still";
  return type;
}

const MOTION_CYCLE: StillMotion[] = ["push-in", "pan-right", "pull-out", "pan-left"];
export const motionFor = (want: unknown, index: number): StillMotion =>
  (["push-in", "pull-out", "pan-left", "pan-right", "parallax"] as unknown[]).includes(want) ? (want as StillMotion) : MOTION_CYCLE[index % MOTION_CYCLE.length];

/** A graphic for a clip the planner gave none for: the title first, then the clip's words as kinetic text. */
export function fallbackGraphic(index: number, words: { title?: string; summary?: string; narration?: string }): PlanTemplate {
  const clean = (s: string | undefined, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  if (index === 0 && clean(words.title, 80)) return { id: "title", props: { text: clean(words.title, 80) } };
  const text = clean(words.narration, 240) || clean(words.summary, 240) || clean(words.title, 80) || "…";
  return { id: "kinetic", props: { text } };
}

/** The planner's instructions for clip types (story pass). */
export function clipTypeRules(format: string, visuals: string, catalog: string): string {
  const allowed = allowedTypes(format, visuals);
  const which =
    visuals === "mixed"
      ? 'LONG FILM MIX: "still" for calm moments (a place, a look, a quiet beat under narration), "ai_video" for action, movement and anyone speaking a line. Never "stock" or "graphic".'
      : visuals !== "auto"
      ? `THE USER CHOSE ${visuals === "ai_video" ? "AI VIDEO" : visuals === "stills" ? "ANIMATED STILLS" : "GRAPHICS & STOCK"}: use only ${allowed.map((t) => `"${t}"`).join(" or ")}, except where someone speaks a line on screen.`
      : {
          drama: 'This format is acted drama: every beat is "ai_video".',
          clip: 'This format is a filmed clip: every beat is "ai_video".',
          narrated: 'Narrated: mostly "still" under the narration, "ai_video" for the moments that need real motion (the hook, the climax), "graphic" for a list, a number or a quote.',
          explainer: 'Explainer: "stock" footage for real places and things, "graphic" for titles, lists, numbers and comparisons. Open with a strong graphic or striking footage.',
          motion: 'Motion graphics: every beat is a "graphic"; words and numbers carry the video.',
        }[format] ?? 'Pick per beat: "ai_video" for characters and action, "still" or "stock" under narration, "graphic" for words and numbers.';
  return [
    "CLIP TYPES: each beat is one of:",
    '- "ai_video": filmed by the AI video model. Characters acting and talking, anything that needs real motion.',
    '- "still": one rich picture with a slow camera move (motion: push-in, pull-out, pan-left, pan-right, parallax). Good under narration.',
    '- "stock": real stock footage found by a search. stockQuery: 2-5 plain English words for what is on screen ("rainy city street at night"); no names, brands or famous people. Never shows the cast.',
    '- "graphic": an animated graphic from the list below. graphic.id is one of the ids; graphic.props follows its shape exactly, with short words and real numbers from the story.',
    "Anyone who speaks a dialogue line on screen needs \"ai_video\": still, stock and graphic beats carry narration only.",
    which,
    `GRAPHICS:\n${catalog}`,
    'graphicsTheme: one look for every graphic in the video: "dark", "light" or "bold" (bold needs graphicsColor: red, blue, green, purple, orange, pink or teal).',
  ].join("\n");
}

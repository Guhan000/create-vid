/**
 * Changing what a clip is made of on the Make page (R2a · A6). Pure and
 * safe in the browser: the page changes its draft with it, and the server
 * applies the same change when the plan is saved (applyPlanEdits).
 */
import { VIDEO_MODELS } from "@/lib/providers/catalog";
import { fallbackGraphic, type ClipType } from "@/lib/engine/clip-types";
import { STILL_MOTIONS, tierModel, type EpisodePlan, type PlanBeat, type StillMotion } from "@/lib/engine/plan";
import { keywordQuery } from "@/lib/engine/stock";
import { checkTemplate, TEMPLATES, type PlanTemplate } from "@/lib/engine/templates";

export type { ClipType };

export const CLIP_KIND_LABEL: Record<ClipType, string> = { ai_video: "AI video", still: "Still", stock: "Stock", graphic: "Graphic" };
export const MOTION_LABEL: Record<StillMotion, string> = { "push-in": "Push in", "pull-out": "Pull out", "pan-left": "Pan left", "pan-right": "Pan right", parallax: "Parallax" };
export const STILL_MOTION_IDS = STILL_MOTIONS;

export const clipTypeOf = (b: Pick<PlanBeat, "source">): ClipType => (b.source === "template" ? "graphic" : b.source);

/** Why a clip can't become `to`, or null when it can. */
export function switchBlocked(beat: PlanBeat, to: ClipType): string | null {
  if (to !== "ai_video" && beat.dialogue.length) return "Someone speaks in this clip, so it stays AI video.";
  return null;
}

/** A short stock search from the clip's words (what happens, its shots, its narration). */
export const stockQueryFor = (b: Pick<PlanBeat, "summary" | "narration" | "prompt" | "shots">) =>
  keywordQuery(`${b.summary ?? ""} ${(b.shots ?? []).map((s) => s.action).join(" ")} ${b.narration ?? ""}`) ?? (b.summary ?? "").slice(0, 60);

/**
 * The clip as another type. What it shows (summary, narration, overlays)
 * stays; what only the old type needs goes. An AI clip's length is kept
 * within what the video model makes.
 */
export function switchClipType(plan: Pick<EpisodePlan, "tier" | "videoModel" | "title">, beat: PlanBeat, to: ClipType): PlanBeat {
  if (clipTypeOf(beat) === to) return beat;
  const blocked = switchBlocked(beat, to);
  if (blocked) throw new Error(blocked);
  const { mode: _m, shots: _s, template: _t, stock: _k, motion: _o, refs: _r, ...rest } = beat;
  void [_m, _s, _t, _k, _o, _r];
  const summary = beat.summary ?? "";
  if (to === "ai_video") {
    const spec = VIDEO_MODELS[tierModel(plan).id];
    const seconds = Math.min(spec.maxSeconds, Math.max(spec.minSeconds, Math.round(beat.seconds)));
    const action = summary || beat.narration || "The scene unfolds.";
    return {
      ...rest,
      source: "ai_video",
      seconds,
      mode: spec.modes.includes("text") ? "text" : "frame",
      prompt: "",
      shots: [{ at: 0, until: seconds, framing: "medium wide shot", camera: "slow push-in", action }],
    };
  }
  if (to === "still") return { ...rest, source: "still", motion: "push-in", prompt: summary };
  if (to === "stock") return { ...rest, source: "stock", stock: { query: stockQueryFor(beat) }, castIds: [], prompt: summary };
  return { ...rest, source: "template", template: fallbackGraphic(1, { title: plan.title, summary, narration: beat.narration }), castIds: [], prompt: summary };
}

/** A graphic's editable words: its text fields as they are now (a list field as a list). */
export function graphicFields(t: PlanTemplate): Record<string, string | string[]> {
  const props = t.props as Record<string, unknown>;
  const out: Record<string, string | string[]> = {};
  for (const f of TEMPLATES[t.id].textFields) {
    const v = props[f];
    if (typeof v === "string") out[f] = v;
    else if (Array.isArray(v) && v.every((x) => typeof x === "string")) out[f] = v as string[];
    else if (v === undefined) out[f] = "";
  }
  return out;
}

/** The graphic with new words in its text fields, checked like a plan's (throws the reason when it doesn't fit). */
export function setGraphicFields(t: PlanTemplate, fields: Record<string, unknown>): PlanTemplate {
  const props: Record<string, unknown> = { ...(t.props as Record<string, unknown>) };
  for (const f of TEMPLATES[t.id].textFields) {
    const v = fields[f];
    if (typeof v === "string") {
      if (v.trim()) props[f] = v;
      else if (typeof props[f] === "string") delete props[f];
    } else if (Array.isArray(v) && Array.isArray(props[f])) {
      props[f] = v.map((x) => String(x));
    }
  }
  const checked = checkTemplate({ id: t.id, props });
  if (!checked.ok) throw new Error(checked.reason);
  const { theme: _theme, ...template } = checked.template;
  void _theme;
  return template as PlanTemplate;
}

/** Labels for a graphic's text fields. */
export const FIELD_LABEL: Record<string, string> = { text: "Words", kicker: "Small line", title: "Title", items: "Items", prefix: "Before", suffix: "After", label: "Label", author: "Who said it", name: "Name", unit: "Unit", caption: "Caption" };

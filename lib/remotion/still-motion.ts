import type { VisualTransformPresetId } from "./transforms";

export type DirectedStillMotion = {
  kind: "push" | "pan" | "reveal" | "hold" | "handheld" | "focus";
  focalPoint: { x: number; y: number };
  focalSource: "inferred" | "provided";
  intensity?: number;
};

/** Conservative inference, not face detection. Coordinates are normalized to the image. */
export function inferStillMotion(prompt: string, preset?: VisualTransformPresetId | null): DirectedStillMotion {
  const subject = /\b(face|portrait|person|woman|man|child|character)\b/i.test(prompt);
  const kind: DirectedStillMotion["kind"] = preset === "handheld_sway" ? "handheld"
    : preset === "slow_push" || preset === "punch_zoom" ? "push"
    : preset ? "pan"
    : /\b(static|hold|diagram|text|product)\b/i.test(prompt) ? "hold"
    : /\b(push|zoom)\b/i.test(prompt) ? "push"
    : /\b(handheld)\b/i.test(prompt) ? "handheld"
    : /\b(rack.focus|focus shift)\b/i.test(prompt) ? "focus"
    : /\b(tower|waterfall|vertical reveal|skyscraper)\b/i.test(prompt) ? "reveal"
    : subject ? "push" : "pan";
  return { kind, focalPoint: { x: 0.5, y: subject ? 0.42 : 0.5 }, focalSource: "inferred" };
}

/** One motion only; bounded overscan avoids exposed edges. Deterministic per frame. */
export function directedStillStyle(motion: DirectedStillMotion, frame: number, duration: number) {
  const progress = Math.max(0, Math.min(1, frame / Math.max(1, duration - 1)));
  const intensity = Number.isFinite(motion.intensity) ? Math.max(0, Math.min(1, motion.intensity!)) : 1;
  const t = progress * progress * (3 - 2 * progress);
  const safeCoordinate = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
  const focal = `${safeCoordinate(motion.focalPoint.x) * 100}% ${safeCoordinate(motion.focalPoint.y) * 100}%`;
  let transform = "none";
  let filter = "none";
  switch (motion.kind) {
    case "push": transform = `scale(${1 + t * 0.06 * intensity})`; break;
    case "pan": transform = `translate3d(${(t - 0.5) * 4 * intensity}%, 0, 0) scale(1.08)`; break;
    case "reveal": transform = `translate3d(0, ${(0.5 - t) * 4 * intensity}%, 0) scale(1.08)`; break;
    case "handheld": transform = `translate3d(${Math.sin(frame * 0.07) * 0.3 * intensity}%, ${Math.sin(frame * 0.05) * 0.2 * intensity}%, 0) scale(1.025)`; break;
    case "focus": transform = "scale(1.02)"; filter = `blur(${(1 - t) * 2}px)`; break;
    case "hold": break;
  }
  return { transform, filter, opacity: 1,
    objectPosition: focal, transformOrigin: motion.kind === "push" ? focal : "50% 50%" };
}

import type { VideoScriptPack } from "@/lib/video-script/types";
import type { ProductionPlan } from "@/lib/video-script/production-plan";

/** Previous-frame conditioning is appropriate only for connected planned shots. */
export function continuesPreviousVisual(script: VideoScriptPack, sceneIndex: number): boolean {
  return script.editDecisionList ? continuesPlannedVisual(script.productionPlan?.shots, sceneIndex) : false;
}

export function recurringVisualSubject(shots: ProductionPlan["shots"] | undefined): string | null {
  if (!shots?.length) return null;
  const counts = new Map<string, { value: string; count: number }>();
  for (const shot of shots) {
    const subject = shot.subject.trim();
    const key = subject.toLocaleLowerCase("en");
    if (key.length < 4 || ["none", "abstract", "unknown"].includes(key)) continue;
    const found = counts.get(key);
    counts.set(key, { value: subject, count: (found?.count ?? 0) + 1 });
  }
  const mostFrequent = [...counts.values()].sort((a, b) => b.count - a.count)[0];
  return mostFrequent && mostFrequent.count >= 2 ? mostFrequent.value : null;
}

export function continuesPlannedVisual(shots: ProductionPlan["shots"] | undefined, sceneIndex: number): boolean {
  if (!shots || sceneIndex <= 1) return false;
  const current = shots.find((shot) => shot.index === sceneIndex);
  const previous = shots.find((shot) => shot.index === sceneIndex - 1);
  if (!current || !previous) return false;
  const meaningful = (value: string) => value.trim().toLocaleLowerCase("en");
  const subject = meaningful(current.subject);
  const location = meaningful(current.location);
  const previousSubject = meaningful(previous.subject);
  const sameSubject = subject !== "none" && subject.length > 3 && subject === previousSubject;
  const noIdentifiableSubject = [subject, previousSubject].every((value) => value === "none" || value === "abstract");
  return sameSubject || (noIdentifiableSubject && location !== "none" && location.length > 3 && location === meaningful(previous.location));
}

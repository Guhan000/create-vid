// Light helpers (no network, no database): safe for the workflow Worker.
import type { PersistedStoryPlan } from "./prepare";
import type { StoryShotPlan } from "./plan-shots";

function characterLabel(character: StoryShotPlan["characters"][number]): string {
  return character.name || (character.role === "main" ? "The main character" : "A supporting character");
}

/** Prompt line naming the on-screen characters for a keyframe. */
export function storyCastLine(plan: StoryShotPlan, characterIds: string[]): string {
  const cast = plan.characters.filter((character) => characterIds.includes(character.id));
  return cast.length
    ? `Characters on screen, each identical to its reference sheet: ${cast.map((character) => `${characterLabel(character)}: ${character.appearance}`).join("; ")}.`
    : "";
}

/** Character-sheet URLs for the characters visible in one shot (main first). */
export function storySheetUrls(plan: PersistedStoryPlan, characterIds: string[]): string[] {
  const ordered = [...characterIds].sort((a, b) => (a === "main" ? -1 : b === "main" ? 1 : 0));
  return ordered.map((id) => plan.sheets[id]?.imageUrl).filter((url): url is string => Boolean(url));
}

/** The shot planned for a scene (every scene has exactly one). */
export function storyShotFor(plan: StoryShotPlan, sceneIndex: number): StoryShotPlan["shots"][number] {
  const shot = plan.shots.find((item) => item.sceneIndex === sceneIndex);
  if (!shot) throw new Error(`The story plan has no shot for scene ${sceneIndex}.`);
  return shot;
}

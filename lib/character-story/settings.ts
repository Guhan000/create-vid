/**
 * 3D Character "Story" format (pipeline v2): a shot-based animated story with
 * consistent characters, instead of one static talking take. These are the
 * user's inputs and the pure helpers both orchestrators share.
 */

export type CharacterFormat = "talking" | "story";
export type StorySpeakingStyle = "narrates" | "talks_to_camera";
export type StoryCameraEnergy = "calm" | "dynamic" | "cinematic";

export type StoryCharacterInput = {
  name: string;
  /** Looks, outfit, personality. Empty for the main character = derived from the brief. */
  description: string;
  role: "main" | "supporting";
};

export type StorySettings = {
  version: 1;
  characters: StoryCharacterInput[];
  speakingStyle: StorySpeakingStyle;
  cameraEnergy: StoryCameraEnergy;
  /** World / location direction; null = from the brief. */
  setting: string | null;
};

export const STORY_MAX_SUPPORTING = 2;
export const STORY_NAME_MAX = 40;
export const STORY_DESCRIPTION_MAX = 300;
export const STORY_SETTING_MAX = 300;

/** Styles that suit character stories, first = default. */
export const STORY_VISUAL_STYLES = [
  "3d-animated", "claymotion", "anime", "comic-book", "watercolor",
  "paper-cutout", "pixel-art", "dark-fantasy", "digital-art", "cinematic",
] as const;
export type StoryVisualStyle = (typeof STORY_VISUAL_STYLES)[number];
export const DEFAULT_STORY_VISUAL_STYLE: StoryVisualStyle = "3d-animated";

export const STORY_SPEAKING_STYLES: readonly { id: StorySpeakingStyle; label: string; description: string }[] = [
  { id: "narrates", label: "Narrates the story", description: "Mostly action shots with the character's voice over them; they speak on camera at key moments." },
  { id: "talks_to_camera", label: "Talks to camera", description: "Mostly the character speaking to the viewer, cut with action shots of the story." },
];
export const STORY_CAMERA_ENERGIES: readonly { id: StoryCameraEnergy; label: string }[] = [
  { id: "calm", label: "Calm" },
  { id: "dynamic", label: "Dynamic" },
  { id: "cinematic", label: "Cinematic" },
];

const clean = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export function isStoryVisualStyle(value: unknown): value is StoryVisualStyle {
  return typeof value === "string" && (STORY_VISUAL_STYLES as readonly string[]).includes(value);
}

/**
 * Validate and normalise the form's story input. Exactly one main character
 * (added when missing), at most two supporting characters with a name or a
 * description; unknown values fall back to defaults.
 */
export function normalizeStorySettings(input: unknown): StorySettings {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const list = Array.isArray(raw.characters) ? raw.characters : [];
  const parsed = list.map((value) => {
    const item = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
    return {
      name: clean(item.name, STORY_NAME_MAX),
      description: clean(item.description, STORY_DESCRIPTION_MAX),
      role: item.role === "main" ? "main" as const : "supporting" as const,
    };
  });
  const main = parsed.find((character) => character.role === "main") ?? { name: "", description: "", role: "main" as const };
  const supporting = parsed
    .filter((character) => character.role === "supporting" && (character.name || character.description))
    .slice(0, STORY_MAX_SUPPORTING);
  return {
    version: 1,
    characters: [main, ...supporting],
    speakingStyle: raw.speakingStyle === "talks_to_camera" ? "talks_to_camera" : "narrates",
    cameraEnergy: raw.cameraEnergy === "calm" || raw.cameraEnergy === "cinematic" ? raw.cameraEnergy : "dynamic",
    setting: clean(raw.setting, STORY_SETTING_MAX) || null,
  };
}

/**
 * Story direction appended to a written brief before scripting. Never used for
 * a pasted script (its words are spoken exactly as written).
 */
export function storyScriptBrief(prompt: string, settings: StorySettings): string {
  const cast = settings.characters.map((character) => {
    const label = character.name || (character.role === "main" ? "the main character" : "a supporting character");
    return `- ${label} (${character.role})${character.description ? `: ${character.description}` : ""}`;
  });
  return [
    prompt.trim(),
    "",
    "STORY FORMAT: an animated short story told by its main character. The narration is the main character speaking in first person; supporting characters appear on screen but do not speak.",
    "Cast:",
    ...cast,
    ...(settings.setting ? [`World / setting: ${settings.setting}`] : []),
    "Write vivid, visual scenes with clear action and a satisfying ending; every scene should show something happening.",
  ].join("\n");
}

/** Pipeline v2 3D generation in Story format (both orchestrators branch on this). */
export function isCharacterStoryPayload(payload: {
  pipelineVersion?: 1 | 2;
  generationMode: string;
  characterFormat?: CharacterFormat | null;
}): boolean {
  return payload.pipelineVersion === 2 && payload.generationMode === "talking_character" && payload.characterFormat === "story";
}

/** Stable short ids for characters (prompt references and sheets). */
export function storyCharacterId(index: number): string {
  return index === 0 ? "main" : `support-${index}`;
}

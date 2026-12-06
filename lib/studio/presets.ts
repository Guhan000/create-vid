/**
 * Studio presets (R2b · B1, D6–D10): one-tap formats the user makes their
 * own. Each preset is data: what the user gives (a text field, an optional
 * photo, choice chips), the settings it starts from, and a planner recipe
 * (story shape, hook, beats, ending, graphics) plus what episode 2 picks up
 * (the series hook, used by R3).
 *
 * Pure and safe in the browser and the engine: icons are names that the UI
 * maps to Phosphor icons. The `studio_presets` table can only hide or
 * reorder these (D7). No preset depends on a fan character or a celebrity
 * (D10).
 */
import type { StudioAspect, StudioCaption, StudioFormat, StudioLength, StudioLook, StudioTier, StudioVisuals } from "./catalog";
import type { STUDIO_MUSIC_MOODS } from "./catalog";

export type MusicMood = (typeof STUDIO_MUSIC_MOODS)[number];

export type PresetIcon = "heart-break" | "hamburger" | "heart" | "book-open" | "sparkle" | "chart-line-up" | "lightning" | "lightbulb" | "paw-print";

export type PresetChoice = { id: string; label: string };

export type PresetInput =
  | { kind: "text"; id: "text"; label: string; example: string; required: boolean; max: number }
  | { kind: "photo"; id: "photo"; label: string; hint: string; required: boolean; /** The consent line shown with the upload (D12). */ consent: string }
  | { kind: "chips"; id: string; label: string; options: PresetChoice[]; default: string };

export type PresetDefaults = {
  format: StudioFormat;
  look: StudioLook;
  length: StudioLength;
  aspect: StudioAspect;
  tier: StudioTier;
  captionStyle: StudioCaption;
  /** The music mood; a chip may pick it instead (see `moodFor`). */
  musicMood: MusicMood;
  visuals: StudioVisuals;
  /** "narrator": a voice-over tells it. "none": no voice at all. Unset: the planner decides. */
  voice?: "narrator" | "none";
};

export type StudioPreset = {
  id: string;
  name: string;
  /** One short line under the name. */
  line: string;
  icon: PresetIcon;
  /** D8: a gradient cover until real sample videos exist. */
  cover: { from: string; to: string };
  inputs: PresetInput[];
  defaults: PresetDefaults;
  /** Planner instructions; `choices` are the chips' picks. */
  recipe: (choices: Record<string, string>) => string;
  /** What the next episode continues from (R3). */
  seriesHook: string;
  /** Text used when the text field is optional and left empty. */
  fallbackText?: (choices: Record<string, string>) => string;
  /** A mood picked by a chip (the pet's genre). */
  moodFor?: (choices: Record<string, string>) => MusicMood;
};

/** D12: the consent line next to every photo of a person. */
export const PHOTO_CONSENT = "This is me, or I have this person's permission.";
const PET_CONSENT = "This is my pet, or I have the owner's permission.";

const GENRE_LABEL: Record<string, string> = { heist: "Heist", space: "Space", romance: "Romance", action: "Action" };

const ORIGINAL_ONLY = "Every character is original: never a known franchise character, a celebrity or a real public figure.";

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: "glow-up-revenge",
    name: "Glow-up revenge",
    line: "Betrayed, broken, then back better than ever",
    icon: "heart-break",
    cover: { from: "#5b1530", to: "#d4a24c" },
    inputs: [
      { kind: "text", id: "text", label: "Who gets betrayed, and by whom?", example: "A shy barista dumped by text the night before prom by her boyfriend", required: true, max: 600 },
      { kind: "photo", id: "photo", label: "Star yourself (optional)", hint: "A clear photo of the face", required: false, consent: PHOTO_CONSENT },
    ],
    defaults: { format: "drama", look: "3d-animated", length: "30", aspect: "9:16", tier: "better", captionStyle: "word-pop", musicMood: "Dramatic", visuals: "auto" },
    recipe: () =>
      [
        "GLOW-UP REVENGE: four movements in order: the betrayal, the low point, the glow-up, the payoff.",
        "The betrayal arrives on a phone: show it with a \"chat\" overlay (the message text on screen) or a \"chat\" graphic.",
        "The low point is quiet and specific. The glow-up is a visible change (style, skill, confidence), shown, not told.",
        "The payoff puts the two face to face again, and the video ends on a twist the viewer didn't see coming.",
        ORIGINAL_ONLY,
      ].join("\n"),
    seriesHook: "The one who betrayed them wants back in, or someone new tries the same trick.",
  },
  {
    id: "food-object-comedy",
    name: "Food & object comedy",
    line: "Everyday things with faces, and a lot to say",
    icon: "hamburger",
    cover: { from: "#7a3b0c", to: "#f2c14e" },
    inputs: [{ kind: "text", id: "text", label: "Which foods or objects, and what's going on?", example: "A nervous avocado on its first day working at a smoothie bar", required: true, max: 600 }],
    defaults: { format: "drama", look: "3d-animated", length: "60", aspect: "9:16", tier: "better", captionStyle: "word-pop", musicMood: "Quirky", visuals: "auto" },
    recipe: () =>
      [
        "OBJECT COMEDY: the characters are foods or objects with expressive faces and human bodies (arms, legs, clothes), in a human-scale world.",
        "They speak: voiced dialogue carries the comedy, short and punchy.",
        "Escalate the absurdity beat by beat. Land exactly 3 jokes, each bigger than the one before; the last one is the biggest and ends the video.",
        ORIGINAL_ONLY,
      ].join("\n"),
    seriesHook: "The same cast faces a new everyday disaster.",
  },
  {
    id: "romance-drama",
    name: "Romance drama series",
    line: "Two leads, one misunderstanding, to be continued",
    icon: "heart",
    cover: { from: "#4a1942", to: "#e48aa6" },
    inputs: [
      { kind: "text", id: "text", label: "The premise", example: "Rival food truck owners parked on the same corner every night", required: true, max: 600 },
      { kind: "chips", id: "era", label: "Era", options: [{ id: "today", label: "Today" }, { id: "90s", label: "90s" }], default: "today" },
    ],
    defaults: { format: "drama", look: "cinematic", length: "60", aspect: "9:16", tier: "better", captionStyle: "phrase", musicMood: "Dramatic", visuals: "auto" },
    recipe: (c) =>
      [
        `ROMANCE DRAMA, set ${c.era === "90s" ? "in the 1990s (clothes, phones, cars and places of the decade)" : "today"}.`,
        "Two leads with chemistry and a reason to stay apart. A misunderstanding drives them apart; a near-moment (almost a kiss, almost a confession) is interrupted.",
        "Dialogue is natural and charged. End on an unresolved moment with the end card \"To be continued…\".",
        ORIGINAL_ONLY,
      ].join("\n"),
    seriesHook: "The misunderstanding comes out, or the near-moment finally happens, and a new obstacle appears.",
  },
  {
    id: "narrated-story",
    name: "Narrated story",
    line: "A what-if told by a narrator, in three acts",
    icon: "book-open",
    cover: { from: "#1c2b4a", to: "#7fa3d1" },
    inputs: [{ kind: "text", id: "text", label: "A topic or a what-if", example: "What if the moon disappeared for one night?", required: true, max: 600 }],
    defaults: { format: "narrated", look: "cinematic", length: "60", aspect: "9:16", tier: "better", captionStyle: "word-pop", musicMood: "Cinematic", visuals: "auto", voice: "narrator" },
    recipe: () =>
      [
        "NARRATED STORY: a narrator tells it; the first line is a hook question that makes the viewer need the answer.",
        "Three acts: the setup, the escalation, the turn. Mostly animated stills under the narration, AI video only for the moments that need real motion.",
        "Close on one short line that lands: a reveal, a reversal or a thought that stays.",
      ].join("\n"),
    seriesHook: "The next what-if in the same world, or what happened after.",
  },
  {
    id: "anime-moment",
    name: "Anime moment",
    line: "One feeling, from quiet to peak and back",
    icon: "sparkle",
    cover: { from: "#2d1b5e", to: "#f29bc5" },
    inputs: [{ kind: "text", id: "text", label: "The scene or the feeling", example: "Two friends on a rooftop the last night before one moves away", required: true, max: 600 }],
    defaults: { format: "drama", look: "anime", length: "30", aspect: "9:16", tier: "better", captionStyle: "phrase", musicMood: "Lofi", visuals: "auto" },
    recipe: () =>
      [
        "ANIME MOMENT: one emotional turn, shaped quiet → peak → soft.",
        "Open in stillness (wind, light, a small gesture), build to one peak moment (a confession, a decision, a burst of motion), then end soft and lingering.",
        "Few words; the images carry the feeling.",
        ORIGINAL_ONLY,
      ].join("\n"),
    seriesHook: "The morning after the moment, and what it changed.",
  },
  {
    id: "split-screen-motivation",
    name: "Split-screen motivation",
    line: "Numbers rising side by side, then the lesson",
    icon: "chart-line-up",
    cover: { from: "#0f3a2e", to: "#5fd39a" },
    inputs: [{ kind: "text", id: "text", label: "3 words or a topic", example: "Read, lift, sleep", required: true, max: 200 }],
    defaults: { format: "motion", look: "auto", length: "30", aspect: "9:16", tier: "better", captionStyle: "none", musicMood: "Action", visuals: "auto", voice: "none" },
    recipe: () =>
      [
        "SPLIT-SCREEN MOTIVATION: every beat is a graphic. No dialogue and no narration: the words on screen carry it.",
        "Use the \"counter\" graphic: two panels side by side (the habit vs. no habit, day 1 vs. day 365) with numbers that rise beat after beat.",
        "Open on a \"title\" graphic with a bold claim. End on a \"title\" or \"quote\" graphic with the lesson in one line.",
        "Use real, plausible numbers. graphicsTheme \"bold\".",
      ].join("\n"),
    seriesHook: "The next habit, with the same split-screen.",
  },
  {
    id: "hero-action",
    name: "Hero action",
    line: "An original hero, three moves, one landing",
    icon: "lightning",
    cover: { from: "#3a0d0d", to: "#ff7a3d" },
    inputs: [{ kind: "text", id: "text", label: "The hero and the threat", example: "A night-shift subway cleaner who can bend light, against a runaway train", required: true, max: 600 }],
    defaults: { format: "drama", look: "cinematic", length: "30", aspect: "9:16", tier: "best", captionStyle: "subtitles", musicMood: "Action", visuals: "auto" },
    recipe: () =>
      [
        "HERO ACTION: an ORIGINAL hero with an original costume and power. Never a known superhero, franchise character or celebrity, and no logos.",
        "Three moves against the threat, each bigger than the last. End on the hero's landing pose.",
        "Fast, readable action; one short line of dialogue at most.",
      ].join("\n"),
    seriesHook: "A bigger threat, and a cost to the hero's power.",
  },
  {
    id: "explainer",
    name: "Explainer",
    line: "A hook, three points, one line to remember",
    icon: "lightbulb",
    cover: { from: "#13324a", to: "#d4a24c" },
    inputs: [{ kind: "text", id: "text", label: "The topic", example: "Why octopuses are so clever", required: true, max: 600 }],
    defaults: { format: "explainer", look: "documentary", length: "60", aspect: "9:16", tier: "better", captionStyle: "word-pop", musicMood: "Inspirational", visuals: "graphics", voice: "narrator" },
    recipe: () =>
      [
        "EXPLAINER: a narrator explains. Open with a hook (a surprising fact or question) in the first line.",
        "Make exactly 3 points. Use the \"list\", \"stat\" and \"versus\" graphics for them, with stock footage between.",
        "End with a one-line summary the viewer can repeat.",
        "Only facts you are sure of; round numbers honestly.",
      ].join("\n"),
    seriesHook: "The next question the viewer would ask about the topic.",
  },
  {
    id: "pet-starring",
    name: "Your pet starring in…",
    line: "Your pet, cast in one big movie moment",
    icon: "paw-print",
    cover: { from: "#3b2a14", to: "#e8b86b" },
    inputs: [
      { kind: "photo", id: "photo", label: "Your pet's photo", hint: "One pet, clearly visible", required: true, consent: PET_CONSENT },
      { kind: "chips", id: "genre", label: "Genre", options: [{ id: "heist", label: "Heist" }, { id: "space", label: "Space" }, { id: "romance", label: "Romance" }, { id: "action", label: "Action" }], default: "action" },
      { kind: "text", id: "text", label: "Your pet's name and anything to add (optional)", example: "Biscuit, a very serious corgi", required: false, max: 300 },
    ],
    defaults: { format: "clip", look: "cinematic", length: "15", aspect: "9:16", tier: "good", captionStyle: "word-pop", musicMood: "Action", visuals: "auto" },
    recipe: (c) =>
      [
        `YOUR PET STARRING IN A ${(GENRE_LABEL[c.genre] ?? "action").toUpperCase()} MOVIE: the user's pet, from their photo, is the first cast member and the star.`,
        "Keep the pet exactly as in the photo (breed, colors, markings), acting like a movie star but still an animal.",
        "One movie moment in one scene, with the genre's look and energy. No people need to speak.",
      ].join("\n"),
    seriesHook: "The pet's next movie, in another genre.",
    fallbackText: (c) => `My pet starring in a ${(GENRE_LABEL[c.genre] ?? "action").toLowerCase()} movie moment`,
    moodFor: (c) => ({ heist: "Suspense", space: "Cinematic", romance: "Cozy", action: "Action" } as Record<string, MusicMood>)[c.genre] ?? "Action",
  },
];

export const PRESET_IDS = STUDIO_PRESETS.map((p) => p.id);

export function presetById(id: unknown): StudioPreset | null {
  return STUDIO_PRESETS.find((p) => p.id === id) ?? null;
}

/** The chips' picks: each known choice, else the chip's default. */
export function presetChoices(preset: StudioPreset, raw: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const input of preset.inputs) {
    if (input.kind !== "chips") continue;
    const v = raw?.[input.id];
    out[input.id] = input.options.some((o) => o.id === v) ? (v as string) : input.default;
  }
  return out;
}

export const presetMood = (preset: StudioPreset, choices: Record<string, string>): MusicMood => preset.moodFor?.(choices) ?? preset.defaults.musicMood;

/** The recipe the planner gets, with the preset's name. */
export function presetRecipe(preset: StudioPreset, choices: Record<string, string>): string {
  return `PRESET "${preset.name}" (follow this recipe; the brief fills it in):\n${preset.recipe(choices)}`;
}

/**
 * Presets in the order shown, from `studio_presets` rows: a row with
 * active = 0 hides its preset, `sort` reorders (lower first). No row means
 * shown, in code order (D7).
 */
export function visiblePresets(rows: { slug: string; active: number | boolean; sort: number }[] = []): StudioPreset[] {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return STUDIO_PRESETS.map((p, i) => ({ p, i, row: bySlug.get(p.id) }))
    .filter(({ row }) => !row || Boolean(row.active))
    .sort((a, b) => (a.row?.sort ?? a.i) - (b.row?.sort ?? b.i) || a.i - b.i)
    .map(({ p }) => p);
}

// Relative imports only: shared by the app, both orchestrators and the Worker.
import type { VoiceDeliveryStyle } from "../elevenlabs/delivery-style";
import type { VisualTransitionPresetId } from "../remotion/transitions";
import type { RenderGrade } from "../remotion/types";

/** What users pick (Moving / Full AI). "auto" = detected from the brief. */
export type VideoGenreChoice =
  | "auto"
  | "mystery"
  | "horror"
  | "motivation"
  | "drama_story"
  | "history"
  | "facts"
  | "bedtime"
  | "finance"
  | "scifi"
  | "comedy"
  | "kids_education"
  | "tech_news"
  | "travel";

/** What a script is written for; "general" when no genre fits. */
export type ResolvedVideoGenre = Exclude<VideoGenreChoice, "auto"> | "general";

export type VideoGenre = {
  id: Exclude<VideoGenreChoice, "auto">;
  label: string;
  description: string;
  /** Spoken-script structure injected into the v2 script prompt. */
  script: { hook: string; beats: string; ending: string; rules: string };
  /** Used when the user leaves voice delivery on Auto. */
  delivery: VoiceDeliveryStyle;
  /** Used when the user leaves transitions on Auto. */
  transition: VisualTransitionPresetId;
  grade: RenderGrade;
  /** Visual style ids shown as "Suggested" (never forced). */
  suggestedStyles: string[];
  /** Music catalog moods/tags (lowercase) that fit; tracks matching them are "Suggested". */
  musicMoods: string[];
};

const NEUTRAL: RenderGrade = { contrast: 1, saturation: 1, warmth: 0, brightness: 1 };

export const VIDEO_GENRES: VideoGenre[] = [
  {
    id: "mystery", label: "Mystery", description: "Unsolved cases, strange events, hidden truths.",
    script: {
      hook: "Open on the single most unsettling fact or question, stated plainly in the first sentence.",
      beats: "Reveal clues in order of increasing strangeness; each beat adds one new detail that raises a question.",
      ending: "End on the open question or the most chilling unexplained detail, not a tidy answer.",
      rules: "Stay factual; mark speculation as speculation. Short sentences, controlled suspense, no gore.",
    },
    delivery: "dramatic", transition: "film_burn",
    grade: { contrast: 1.08, saturation: 0.82, warmth: 0, brightness: 0.95, grain: 0.3 },
    suggestedStyles: ["film-noir", "cinematic", "dark-fantasy", "vintage-film"],
    musicMoods: ["suspense", "mystery", "tension", "true-crime"],
  },
  {
    id: "horror", label: "Horror", description: "Creepy stories and eerie encounters.",
    script: {
      hook: "Start inside the scary moment with a sensory detail (a sound, a shadow, a smell).",
      beats: "Build dread slowly: normal situation, small wrong detail, escalation, the reveal.",
      ending: "Close on a final twist or a lingering threat that stays with the viewer.",
      rules: "Suggest rather than show; no graphic violence. Vary sentence length to control pacing.",
    },
    delivery: "dramatic", transition: "ripple_warp",
    grade: { contrast: 1.12, saturation: 0.7, warmth: 0, brightness: 0.9, grain: 0.4 },
    suggestedStyles: ["dark-fantasy", "film-noir", "cinematic", "retro-vhs"],
    musicMoods: ["suspense", "tension", "dramatic"],
  },
  {
    id: "motivation", label: "Motivation", description: "Mindset, discipline and comeback stories.",
    script: {
      hook: "Open with a bold, direct statement or a hard truth the viewer recognises in themselves.",
      beats: "Struggle, turning point, the principle, a concrete action the viewer can take today.",
      ending: "Finish with one punchy, quotable line that calls the viewer to act.",
      rules: "Second person, short declarative sentences, no clichés stacked together, no fake quotes.",
    },
    delivery: "energetic", transition: "flash_zoom",
    grade: { contrast: 1.08, saturation: 1.08, warmth: 0.25, brightness: 1.02 },
    suggestedStyles: ["cinematic", "realistic", "documentary"],
    musicMoods: ["inspirational", "hype", "uplifting"],
  },
  {
    id: "drama_story", label: "Drama / Reddit story", description: "Relationship drama and first-person stories.",
    script: {
      hook: "Open with the most dramatic moment or the question everyone wants answered (\"Am I wrong for…\").",
      beats: "Context, the conflict, escalation, the confrontation, the outcome.",
      ending: "End on the outcome or a cliffhanger that invites viewers to weigh in.",
      rules: "First person, conversational, specific details, no real names or identifying information.",
    },
    delivery: "warm", transition: "whip_slide", grade: NEUTRAL,
    suggestedStyles: ["realistic", "cinematic", "digital-art"],
    musicMoods: ["dramatic", "lofi", "reflective", "piano"],
  },
  {
    id: "history", label: "History", description: "Events, empires and people of the past.",
    script: {
      hook: "Open with the surprising consequence or a vivid moment in time, dated if useful.",
      beats: "Setting, the key people, the turning point, what changed because of it.",
      ending: "Close with why it still matters today or a surprising afterlife of the event.",
      rules: "Accurate dates and names only; no invented quotes; present tense for immersion is fine.",
    },
    delivery: "authoritative", transition: "cinematic_wipe",
    grade: { contrast: 1.04, saturation: 0.9, warmth: 0.45, brightness: 1, grain: 0.25 },
    suggestedStyles: ["oil-painting", "vintage-film", "documentary", "cinematic"],
    musicMoods: ["cinematic", "documentary", "dramatic", "strings"],
  },
  {
    id: "facts", label: "Facts / Did you know", description: "Surprising facts and quick explainers.",
    script: {
      hook: "Lead with the most surprising fact in one sentence; no warm-up.",
      beats: "One fact per beat, each with a vivid comparison that makes it stick.",
      ending: "End on the most mind-blowing fact or a quick takeaway.",
      rules: "Only well-established facts; plain language; numbers rounded for speech.",
    },
    delivery: "energetic", transition: "cross_zoom", grade: NEUTRAL,
    suggestedStyles: ["3d-animated", "digital-art", "realistic", "minimalist"],
    musicMoods: ["quirky", "trending", "pop", "tech"],
  },
  {
    id: "bedtime", label: "Bedtime / Fables", description: "Calm stories and fables for winding down.",
    script: {
      hook: "Open gently with a once-upon-a-time style line that sets a cosy scene.",
      beats: "A simple journey with one gentle challenge and a kind resolution.",
      ending: "End softly with a calm closing line and, for fables, a one-sentence moral.",
      rules: "Soothing, simple vocabulary; no scary moments; slow, even rhythm.",
    },
    delivery: "calm", transition: "dreamy_zoom",
    grade: { contrast: 0.96, saturation: 0.92, warmth: 0.5, brightness: 1.03, grain: 0.1 },
    suggestedStyles: ["watercolor", "paper-cutout", "claymotion", "3d-animated"],
    musicMoods: ["cozy", "lofi", "piano", "chill"],
  },
  {
    id: "finance", label: "Finance", description: "Money, investing and side-hustle explainers.",
    script: {
      hook: "Open with a concrete money outcome or a costly mistake the viewer might be making.",
      beats: "The problem, the principle, a worked example with simple numbers, the action.",
      ending: "Close with one clear step and a short disclaimer that this isn't financial advice.",
      rules: "No guarantees or get-rich claims; simple numbers; define jargon in a few words.",
    },
    delivery: "authoritative", transition: "whip_slide", grade: NEUTRAL,
    suggestedStyles: ["minimalist", "3d-animated", "realistic"],
    musicMoods: ["corporate", "clean", "saas"],
  },
  {
    id: "scifi", label: "Sci-fi", description: "Futures, space and what-if stories.",
    script: {
      hook: "Open with a striking what-if or an image from the future.",
      beats: "The world, the change, the consequence, the human moment inside it.",
      ending: "End on a mind-bending twist or a question about our own future.",
      rules: "Keep invented technology consistent; ground it with one relatable detail.",
    },
    delivery: "dramatic", transition: "ripple_warp",
    grade: { contrast: 1.06, saturation: 1.1, warmth: 0, brightness: 1, grain: 0.15 },
    suggestedStyles: ["cyberpunk", "cinematic", "digital-art", "surreal"],
    musicMoods: ["cinematic", "synth", "synthwave", "tech"],
  },
  {
    id: "comedy", label: "Comedy", description: "Funny stories, skits and relatable bits.",
    script: {
      hook: "Open with a relatable situation or an absurd premise in one line.",
      beats: "Set-up, escalation, misdirection, the punchline.",
      ending: "Land the biggest laugh last; a quick tag line after it is fine.",
      rules: "Short lines, clear timing, punch words at sentence ends, no punching down.",
    },
    delivery: "playful", transition: "flash_zoom",
    grade: { contrast: 1.02, saturation: 1.12, warmth: 0.15, brightness: 1.03 },
    suggestedStyles: ["comic-book", "3d-animated", "claymotion", "pixel-art"],
    musicMoods: ["quirky", "comedy", "playful"],
  },
  {
    id: "kids_education", label: "Kids education", description: "Learning for curious kids.",
    script: {
      hook: "Open with a fun question a child would ask.",
      beats: "Explain in tiny steps with friendly comparisons and one simple example each.",
      ending: "End with a quick recap and an invitation to try or notice something.",
      rules: "Simple words, short sentences, warm and encouraging, nothing scary.",
    },
    delivery: "warm", transition: "cross_zoom",
    grade: { contrast: 1, saturation: 1.12, warmth: 0.2, brightness: 1.04 },
    suggestedStyles: ["3d-animated", "claymotion", "watercolor", "paper-cutout"],
    musicMoods: ["playful", "quirky", "cozy"],
  },
  {
    id: "tech_news", label: "Tech / AI news", description: "New tools, launches and what they mean.",
    script: {
      hook: "Lead with what changed and why the viewer should care, in one sentence.",
      beats: "What it is, what it does, a concrete example, the catch or limitation.",
      ending: "Close with what to watch next or how to try it.",
      rules: "Only facts from the brief; no speculation stated as fact; plain language.",
    },
    delivery: "energetic", transition: "whip_slide", grade: NEUTRAL,
    suggestedStyles: ["minimalist", "digital-art", "cyberpunk", "realistic"],
    musicMoods: ["corporate", "tech", "synth", "clean"],
  },
  {
    id: "travel", label: "Travel", description: "Places, hidden gems and travel tips.",
    script: {
      hook: "Open with the most breathtaking image or surprising fact about the place.",
      beats: "Arrival, the highlights in order, one insider tip, the feeling of being there.",
      ending: "End with an inviting line that makes the viewer want to go.",
      rules: "Concrete sensory details; accurate place names; no outdated prices.",
    },
    delivery: "warm", transition: "cinematic_wipe",
    grade: { contrast: 1.04, saturation: 1.1, warmth: 0.3, brightness: 1.02, grain: 0.1 },
    suggestedStyles: ["cinematic", "documentary", "watercolor", "realistic"],
    musicMoods: ["acoustic", "chill", "uplifting", "lifestyle"],
  },
];

export const VIDEO_GENRE_IDS = VIDEO_GENRES.map((genre) => genre.id);
export const VIDEO_GENRE_CHOICES: VideoGenreChoice[] = ["auto", ...VIDEO_GENRE_IDS];

export function isVideoGenreChoice(value: unknown): value is VideoGenreChoice {
  return typeof value === "string" && (VIDEO_GENRE_CHOICES as string[]).includes(value);
}

export function getVideoGenre(id: string | null | undefined): VideoGenre | null {
  return VIDEO_GENRES.find((genre) => genre.id === id) ?? null;
}

/** The user's choice wins; "auto" falls back to the detected genre. */
export function resolveVideoGenre(choice: string | null | undefined, detected: string | null | undefined): ResolvedVideoGenre {
  if (choice && choice !== "auto" && getVideoGenre(choice)) return choice as ResolvedVideoGenre;
  return getVideoGenre(detected) ? (detected as ResolvedVideoGenre) : "general";
}

/** Voice delivery: an explicit user choice wins; "auto" takes the genre's delivery. */
export function genreDeliveryStyle(
  userStyle: VoiceDeliveryStyle | null | undefined,
  genre: string | null | undefined,
): VoiceDeliveryStyle {
  if (userStyle && userStyle !== "auto") return userStyle;
  return getVideoGenre(genre)?.delivery ?? "auto";
}

/** Script prompt lines for a genre (empty for "general"). */
export function genreScriptDirection(genre: string | null | undefined): string[] {
  const found = getVideoGenre(genre);
  if (!found) return [];
  return [
    `Genre: ${found.label}. Write it the way top ${found.label.toLowerCase()} short-form channels do.`,
    `- Hook (first sentence): ${found.script.hook}`,
    `- Structure across the scenes: ${found.script.beats}`,
    `- Ending (last spoken line): ${found.script.ending}`,
    `- Genre rules: ${found.script.rules}`,
  ];
}

/** True when a catalog track's mood or tags fit the genre (music picker hint). */
export function genreSuggestsTrack(
  genre: string | null | undefined,
  track: { mood: string; tags: readonly string[] },
): boolean {
  const moods = getVideoGenre(genre)?.musicMoods;
  if (!moods?.length) return false;
  return moods.includes(track.mood.toLowerCase()) || track.tags.some((tag) => moods.includes(tag.toLowerCase()));
}

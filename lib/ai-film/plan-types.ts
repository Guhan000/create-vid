/**
 * AI Film shot plan, written by the pipeline (Phase 4) into
 * `video_generations.ai_film_plan`. Shot lengths are whole seconds (5-15,
 * Pruna Pro limits) that sum exactly to the film's target duration.
 */

export type AiFilmDialogue = {
  /** Who speaks: a reference id ("ref-1") or a planned character name. */
  speaker: string;
  /** The exact words, spoken by the video model itself. */
  line: string;
  /** Delivery cue appended to the prompt ("whispered, tense"). */
  delivery: string;
  /** Quality v3 scene clips (D1): what the speaker does while or right after saying it. */
  action?: string;
};

export type AiFilmShot = {
  index: number;
  durationSeconds: number;
  /** Reference ids shown in this shot (subset of the film's references). */
  refIds: string[];
  /** Still-image prompt for the shot's first frame; keeps every count verbatim. */
  keyframePrompt: string;
  /** Motion + action for the video model; keeps every count verbatim. */
  motionPrompt: string;
  camera: string;
  /** At most one spoken line per shot (group screams/cheers live in `sound`). */
  dialogue: AiFilmDialogue | null;
  /** Ambience, effects and group vocals for this shot. */
  sound: string;
  /** Quality v2: text the viewer reads over this shot (a phone message, a sign); drawn by Remotion. */
  onScreenText?: string;
  /** Quality v2: recurring cast in this shot (names from `plan.cast`). */
  castNames?: string[];
  /** Quality v2: where the shot happens (an id from `plan.locations`). */
  locationId?: string;
  /** Quality v2: story-critical objects in the shot (ids from `plan.props`). */
  propIds?: string[];
  /**
   * Quality v3 (C2): the keyframe as a structured FLUX.2 prompt. It is
   * serialized as the image prompt, and `keyframePrompt` keeps a flat copy for
   * logs and older readers.
   */
  keyframe?: AiFilmKeyframeSpec;
  /**
   * Quality v3 scene clips (D1): the whole exchange in this clip, in order.
   * Several speakers may talk in one clip. `dialogue` keeps the first line
   * for older readers. Absent on one-line shots.
   */
  lines?: AiFilmDialogue[];
  /** Quality v3 scene clips (D1): what happens before the first line. */
  opening?: string;
  /** Quality v3 scene clips (D1): the visible reaction that ends the clip. */
  closing?: string;
};

/** Quality v3 (C2): a FLUX.2 structured still, "grand and rich, never minimal". */
export type AiFilmKeyframeSpec = {
  scene: string;
  subjects: Array<{ description: string; wardrobe: string; expression: string; pose: string; position: string }>;
  background: string;
  lighting: string;
  color_palette: string[];
  mood: string;
  style: string;
  composition: string;
  camera: { angle: string; distance: string; lens_mm: number; f_number: string; iso: number; focus: string };
};

/** Quality v2: a recurring character's fixed look, an id'd place, or an id'd object. */
export type AiFilmCastMember = { name: string; look: string };
export type AiFilmPlace = { id: string; description: string };

/** Quality v2: a reference image drawn once so a character, place or object looks the same in every shot. */
export type AiFilmAnchor = AiFilmSheet & { kind: "cast" | "location" | "prop"; id: string };

export type AiFilmPlan = {
  version: 1;
  title: string;
  synopsis: string;
  /** One fixed voice description per speaking character, repeated in every shot. */
  voiceCards: Record<string, string>;
  /**
   * With no reference images: the subject that recurs across shots (its look),
   * drawn once as a sheet that conditions every keyframe. Null when none.
   */
  recurringSubject: string | null;
  sheet: AiFilmSheet | null;
  /**
   * "Make next episode": the cast carried over from the previous episode
   * (voice cards and the subject sheet are reused as-is; these frames show
   * the returning characters). Absent on one-off films and older plans.
   */
  series?: AiFilmSeriesCast | null;
  shots: AiFilmShot[];
  /** "model" = planned by the LLM; "fallback" = deterministic plan. */
  source: "model" | "fallback";
  /**
   * Quality v2 opt-in, stamped once at planning time (lib/ai-film/quality.ts).
   * Absent on older plans, which keep the original behaviour.
   */
  quality?: "v2" | "v3";
  /** Quality v2: the film's emotional tone, which picks its score (lib/ai-film/music.ts). */
  mood?: import("./music").AiFilmMusicMood;
  /** Quality v2: the library score under the film; null = no music. Absent on older plans. */
  music?: import("./music").AiFilmMusic | null;
  /** Quality v2 (A4): opening text card, only when the brief asks for one. */
  hookText?: string | null;
  /** Quality v2 (A4): closing text over the frozen last frame, only when the brief asks for one. */
  endCardText?: string | null;
  /** Quality v2 (A5): continuity bible. */
  cast?: AiFilmCastMember[];
  locations?: AiFilmPlace[];
  props?: AiFilmPlace[];
  /** Quality v2 (A5): reference images drawn at planning time; [] = none drawn; absent = not tried yet. */
  anchors?: AiFilmAnchor[];
  /**
   * Quality v3 (C1): the dialogue language the film actually uses (BCP-47).
   * It's the one the prompt asks for, else the picker's. Absent on older
   * plans, which use the settings' language.
   */
  language?: string;
  /** Quality v3 (C1): the film's target length (30/60/90); the shots sum to exactly this. */
  targetSeconds?: number;
  /** Quality v3 (C1): the story writer's screenplay, kept for the shot planner, support and logs. */
  story?: AiFilmStory;
  /** Quality v3 (C4): one score description repeated in every clip, so the model's own music stays consistent. */
  score?: string;
  /** Quality v3 (C2): the chosen visual style's image direction, added to every keyframe (from the style catalog). */
  styleDirection?: string;
  /** Quality v3 (D2): ONE film look (style, palette, lens, light) used word for word in every keyframe. */
  look?: string;
};

/** Quality v3 (C1): the story writer's output (pass 1 of planning). */
export type AiFilmStory = {
  logline: string;
  /** True when the user's script was longer than the length allows and was tightened. */
  condensed: boolean;
  beats: Array<{
    purpose: "hook" | "build" | "climax" | "ending";
    action: string;
    /** Spoken lines in order; the user's own lines are kept word for word. */
    lines: Array<{ speaker: string; line: string; delivery: string }>;
    onScreenText: string;
    /** D3: the visible reaction that closes the beat. */
    reaction?: string;
  }>;
};

export type AiFilmSheet = {
  imageUrl: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: string;
};

export type AiFilmSeriesCast = {
  /** The previous episode (the user's own completed AI Film). */
  fromId: string;
  /** Up to two previous-episode keyframes showing the returning characters. */
  images: string[];
};

// Shared data for the free AI Video Prompt Generator
// (/tools/ai-video-prompt-generator): the model targets, looks, lengths and
// the example shown before anyone generates. The model facts (best for, max
// length, resolutions, reference-image syntax) come from the AI Clip registry,
// so the page can't drift from what CreatVid actually runs.
// Relative imports only: the blog Remotion bundle (OG card) imports this file.
import { AI_CLIP_MODELS, AI_CLIP_PROMPT_MAX, type AiClipModel } from "../ai-clip/models";

export const PROMPT_IDEA_MIN = 3;
export const PROMPT_IDEA_MAX = 400;
/** Generated prompts stay under the AI Clip limit with room to edit. */
export const PROMPT_CHAR_BUDGET = Math.min(1800, AI_CLIP_PROMPT_MAX - 200);

export type TargetId = "seedance" | "kling" | "wan" | "grok" | "pvideo" | "other";

export type PromptTarget = {
  id: TargetId;
  label: string;
  /** AI Clip model ids this target covers (empty for "other"). */
  modelIds: string[];
  /** How to prompt it: shown on the page and sent to the model. */
  rule: string;
};

export const TARGETS: PromptTarget[] = [
  {
    id: "seedance",
    label: "Seedance 2.0",
    modelIds: ["bytedance/seedance-2.0", "bytedance/seedance-2.0-fast"],
    rule: "Write the action as a sequence in time order. Put any spoken line in double quotes and say who speaks it. It keeps a character steady through longer action, so a 10 or 15 second clip can carry two or three beats.",
  },
  {
    id: "kling",
    label: "Kling 4.0",
    modelIds: ["kwaivgi/kling-v4.0"],
    rule: "Describe weight and contact: feet on wet pavement, fabric catching wind, a hand closing around a mug. Realistic people and physics are where it's strongest, so give it physical detail to work with.",
  },
  {
    id: "wan",
    label: "Wan 3",
    modelIds: ["alibaba/wan-3"],
    rule: "One subject, one action, one camera move, in short literal sentences. Save multi-beat stories for Seedance or Kling.",
  },
  {
    id: "grok",
    label: "Grok Imagine",
    modelIds: ["xai/grok-imagine-video"],
    rule: "Lean into energy: big, readable motion and a clear mood. Name the music style and the sound effects in the AUDIO line.",
  },
  {
    id: "pvideo",
    label: "P-Video 2",
    modelIds: ["prunaai/p-video-2"],
    rule: "Keep it to two or three tight sentences. CreatVid runs it with prompt upsampling on, which expands a short prompt for you, so a long one gets padded twice.",
  },
  {
    id: "other",
    label: "Other models",
    modelIds: [],
    rule: "The same seven parts work in Veo, Sora, Runway and Luma. Check that model's own guide for how it wants dialogue and sound written.",
  },
];

export const TARGET_BY_ID = Object.fromEntries(TARGETS.map((t) => [t.id, t])) as Record<TargetId, PromptTarget>;

/** The first AI Clip model a target covers, for the model guide table. */
export function targetModel(target: PromptTarget): AiClipModel | null {
  return AI_CLIP_MODELS.find((m) => target.modelIds.includes(m.id)) ?? null;
}

/** "[Image1]" / "@image_1": how a model refers to attached reference images, from the AI Clip builders. */
export function referenceSyntax(target: PromptTarget): string | null {
  if (target.id === "seedance") return "[Image1]";
  if (target.id === "kling") return "@image_1";
  return null;
}

export type LookId = "cinematic" | "realistic" | "ugc" | "commercial" | "animated" | "anime";

export const LOOKS: { id: LookId; label: string; rule: string }[] = [
  { id: "cinematic", label: "Cinematic", rule: "Film look: shallow depth of field, motivated light with a clear source, gentle film grain, a deliberate camera move." },
  { id: "realistic", label: "Documentary", rule: "Natural light, real textures, unposed behavior, a steady handheld or tripod camera. Nothing should look staged." },
  { id: "ugc", label: "Phone / UGC", rule: "Shot on a phone: vertical handheld framing, slight shake, available light, a person filming themselves or a friend. Casual, not polished." },
  { id: "commercial", label: "Product ad", rule: "Studio commercial: clean background, controlled key light with a soft rim, slow orbit or push-in, the product sharp and centered, no logos or readable text." },
  { id: "animated", label: "3D animated", rule: "Stylized 3D animation: rounded shapes, soft global illumination, expressive faces, saturated but not neon colors." },
  { id: "anime", label: "Anime", rule: "Hand-drawn anime look: clean line art, cel shading, painted backgrounds, dramatic wind and hair motion." },
];

export const LOOK_BY_ID = Object.fromEntries(LOOKS.map((l) => [l.id, l])) as Record<LookId, (typeof LOOKS)[number]>;

export type PromptSeconds = 5 | 10 | 15;

/** Words per prompt and action beats per clip length. */
export const PROMPT_LENGTHS: { seconds: PromptSeconds; words: [number, number]; beats: number; use: string }[] = [
  { seconds: 5, words: [50, 80], beats: 1, use: "One action. Hooks, loops and B-roll" },
  { seconds: 10, words: [80, 120], beats: 2, use: "An action and a payoff" },
  { seconds: 15, words: [110, 160], beats: 3, use: "A small scene with a beginning, middle and end" },
];

export function promptLength(seconds: PromptSeconds): (typeof PROMPT_LENGTHS)[number] {
  return PROMPT_LENGTHS.find((l) => l.seconds === seconds) ?? PROMPT_LENGTHS[0];
}

export type PromptAspect = "9:16" | "16:9" | "1:1";

export const PROMPT_ASPECTS: { id: PromptAspect; label: string; rule: string }[] = [
  { id: "9:16", label: "9:16", rule: "Vertical frame for Shorts, TikTok and Reels: keep the subject centered and tall in the frame, favor vertical motion (rising, falling, walking toward camera) over wide side-to-side action." },
  { id: "16:9", label: "16:9", rule: "Horizontal frame: room for wide establishing shots and side-to-side tracking." },
  { id: "1:1", label: "1:1", rule: "Square frame: one centered subject, tight framing, little empty space." },
];

/** Words that make prompts worse: they add no information, and some models render them as artifacts. */
export const FILLER_WORDS = ["stunning", "breathtaking", "epic", "masterpiece", "8k", "4k", "ultra-detailed", "hyperrealistic", "award-winning", "trending on artstation", "high quality", "best quality"];

/** The seven parts every prompt is built from, in the order the generator writes them. */
export const PROMPT_PARTS: { id: string; name: string; job: string; example: string }[] = [
  { id: "shot", name: "Shot & camera", job: "Where the camera is and how it moves. The one part most prompts leave out.", example: "Low tracking shot at dog height" },
  { id: "subject", name: "Subject", job: "Who or what, with two or three things you could see.", example: "a golden retriever with a canvas mail satchel strapped across its back" },
  { id: "action", name: "Action", job: "What happens, in the order it happens. One beat per five seconds.", example: "turns up a brick path, drops an envelope from its mouth into a black porch mailbox and looks back at the camera" },
  { id: "setting", name: "Setting", job: "A real place, a time of day and one detail that makes it specific.", example: "a maple-lined sidewalk in a small Vermont town" },
  { id: "light", name: "Light", job: "Where the light comes from. It sets the mood faster than any adjective.", example: "late-afternoon sun through orange leaves, long shadows across the path" },
  { id: "style", name: "Style", job: "The look in a few words: film, documentary, phone, 3D, anime.", example: "warm cinematic color, shallow depth of field, soft film grain" },
  { id: "sound", name: "Sound", job: "Two to four sounds you'd hear, and any spoken line in quotes. Models with audio follow it.", example: "AUDIO: paws on pavement, the satchel jingling, leaves rustling" },
];

export type GeneratedPrompt = { angle: string; prompt: string; note: string };

export const EXAMPLE_IDEA = "A golden retriever delivering the mail in a small town";
export const EXAMPLE_TARGET: TargetId = "seedance";
export const EXAMPLE_LOOK: LookId = "cinematic";
export const EXAMPLE_ASPECT: PromptAspect = "9:16";
export const EXAMPLE_SECONDS: PromptSeconds = 10;

export const EXAMPLE_PROMPTS: GeneratedPrompt[] = [
  {
    angle: "Follow the action",
    prompt:
      "Low tracking shot at dog height following a golden retriever with a canvas mail satchel strapped across its back as it trots down a maple-lined sidewalk in a small Vermont town. It turns up a brick path, rises onto its hind legs, drops an envelope from its mouth into a black porch mailbox and looks back at the camera, tail wagging. Late-afternoon sun through orange leaves, long shadows across the path. Warm cinematic color, shallow depth of field, soft film grain. The camera keeps pace, then slows and settles on the dog's face.\nAUDIO: paws on pavement, the satchel jingling, leaves rustling, the mailbox lid clanking shut.",
    note: "Camera at the dog's eye level makes it the hero, and the look back gives the clip an ending.",
  },
  {
    angle: "Reveal from across the street",
    prompt:
      "Slow push-in from across a quiet small-town street toward a white house with a green porch, where a golden retriever wearing a canvas mail satchel waits at the front steps. An elderly woman in a cardigan opens the screen door, and the dog lifts its head and offers her an envelope from its mouth. She laughs and takes it. Golden-hour light, maple trees in full fall color, a red bicycle leaning on the fence. Warm cinematic color, gentle film grain, 9:16 frame with the porch centered.\nAUDIO: birdsong, a screen door creaking open, the woman saying \"Right on time, Biscuit.\"",
    note: "The push-in builds a small reveal, and one quoted line gives Seedance a voice to perform.",
  },
  {
    angle: "Close detail",
    prompt:
      "Macro close-up of a golden retriever's mouth gently holding a cream envelope, whiskers catching the light, as it walks forward toward the camera. Rack focus from the envelope to the dog's eyes as it stops and tilts its head. Soft afternoon backlight through fall leaves, a blurred small-town street behind it. Warm cinematic color, very shallow depth of field.\nAUDIO: soft footsteps on leaves, a quiet huff of breath, a distant church bell.",
    note: "A tight detail shot is the easiest way to open a Short: one clear subject, no clutter.",
  },
];

/** Original ideas for "Surprise me" (client-side, doesn't count against the limit). */
export const PROMPT_PREMISES: { idea: string; look: LookId }[] = [
  { idea: "A lighthouse keeper's cat watching a storm roll in over Lake Superior", look: "cinematic" },
  { idea: "Steam rising from a bowl of ramen at a counter in a rainy late-night diner", look: "commercial" },
  { idea: "A kid on a bike racing a summer thunderstorm home through Kansas wheat fields", look: "cinematic" },
  { idea: "A pair of white running shoes splashing through a puddle at sunrise", look: "commercial" },
  { idea: "A robot barista carefully pouring latte art for its first customer", look: "animated" },
  { idea: "A street drummer on upside-down buckets in a New York subway station", look: "realistic" },
  { idea: "A girl filming her first time seeing snow in her own backyard", look: "ugc" },
  { idea: "A paper boat sailing down a gutter stream after the rain", look: "cinematic" },
  { idea: "A swordswoman standing on a rooftop as cherry blossoms swirl in the wind", look: "anime" },
  { idea: "A hot air balloon lifting off over red rocks in Sedona at dawn", look: "cinematic" },
  { idea: "A grandpa teaching his grandson to cast a fishing line off a wooden dock", look: "realistic" },
  { idea: "A tiny astronaut hamster stepping out onto a cheese-colored moon", look: "animated" },
  { idea: "Someone unboxing a glowing smart lamp on their bedroom desk", look: "ugc" },
  { idea: "A bottle of cold brew sweating on a sunlit wooden table", look: "commercial" },
  { idea: "A lone wolf crossing a frozen river in Yellowstone at blue hour", look: "realistic" },
  { idea: "A food truck chef flipping tacos as the dinner rush lines up", look: "cinematic" },
];

/** Weak prompt → strong prompt, each fixing one thing. */
export const PROMPT_FIXES: { weak: string; strong: string; fix: string }[] = [
  {
    weak: "a car driving, cinematic",
    strong: "Low drone shot chasing a red 1967 pickup down a two-lane desert road in Utah at sunrise, dust trailing behind it, the camera rising slowly to reveal the mesa ahead.",
    fix: "Say where the camera is and how it moves",
  },
  {
    weak: "a woman drinking coffee",
    strong: "Close-up of a nurse in navy scrubs at 6 a.m., both hands around a steaming paper cup, eyes closing as she takes the first sip, window light from the left, rain on the glass behind her.",
    fix: "A specific person and one small action",
  },
  {
    weak: "epic battle with dragons, explosions, an army and a castle",
    strong: "Wide shot of a single dragon landing on a castle wall at dusk, stones cracking under its claws, soldiers below stepping back, torchlight flickering. AUDIO: wingbeats, crumbling stone, a low roar.",
    fix: "One beat per five seconds, not five at once",
  },
  {
    weak: "make it funny",
    strong: "A pigeon in a tiny orange safety vest directs traffic at a busy Chicago crosswalk, puffing its chest each time a car stops. Handheld street-level shot, bright midday light. AUDIO: car horns, one proud coo.",
    fix: "Show the joke instead of asking for it",
  },
];

/** Camera language that reads on a phone screen, defined in one line each. */
export const CAMERA_MOVES: { name: string; what: string; use: string }[] = [
  { name: "Push-in", what: "The camera moves slowly toward the subject.", use: "Builds tension or focus. The safest move for a hook." },
  { name: "Pull-out", what: "The camera moves away to show more of the scene.", use: "Reveals scale or a surprise in the surroundings." },
  { name: "Tracking shot", what: "The camera moves alongside or behind a moving subject.", use: "Walking, running, driving. Keeps energy without cuts." },
  { name: "Orbit", what: "The camera circles the subject.", use: "Products, heroes and dramatic moments." },
  { name: "Crane up", what: "The camera rises vertically, often over the subject.", use: "Endings and big reveals. Works well in 9:16." },
  { name: "Handheld", what: "Slight natural shake, as if someone is holding the camera.", use: "UGC, documentary and anything that should feel real." },
  { name: "FPV drone", what: "A fast first-person flight through a space.", use: "Speed and thrills: canyons, cities, buildings." },
  { name: "Locked-off", what: "The camera doesn't move at all.", use: "Comedy, product demos and moments where the action is the show." },
];

export function promptWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

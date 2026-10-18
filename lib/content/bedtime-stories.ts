// Ages, lengths, the story shape and the example story for the free Bedtime
// Story Generator (/tools/bedtime-story-generator). The API prompt, the tool
// UI and the tool page all read from here, so an age band's rules and the
// shape the page explains are the ones the model is told to follow.

import { countWords } from "./shorts-script";
import { PACES, secondsFor, wordsFor } from "./speech-time";

/** Bedtime stories are read at the calm pace (lib/content/speech-time.ts). */
export const READ_ALOUD_WPM = PACES[0].wpm;

export type AgeBandId = "2-4" | "5-7" | "8-10";

export type AgeBand = {
  id: AgeBandId;
  label: string;
  /** How long sentences run, for the page table. */
  sentences: string;
  /** What holds this age, for the page table. */
  works: string;
  /** What keeps them awake or loses them, for the page table. */
  skip: string;
  /** Instruction for the model. */
  rule: string;
};

export const AGE_BANDS: AgeBand[] = [
  {
    id: "2-4",
    label: "Ages 2–4",
    sentences: "4 to 8 words",
    works: "A refrain they can say with you, sounds to copy, animals and everyday things like bath, blanket and moon",
    skip: "Twists, more than two characters, anything that happens far from home",
    rule: "Sentences of 4 to 8 words. Very simple words. Repeat one short refrain at least three times so the child can join in. One or two characters, one tiny problem, everything close to home. Use sounds the reader can make (splash, whoosh, hush).",
  },
  {
    id: "5-7",
    label: "Ages 5–7",
    sentences: "Up to 12 words",
    works: "One small adventure, a problem the hero solves on their own, a gentle joke, one or two new words",
    skip: "Villains, long descriptions, a moral said out loud",
    rule: "Sentences of up to 12 words. Everyday words plus one or two new ones the story makes clear. One small adventure with a problem the main character solves by their own effort. One gentle bit of humor. Show the lesson through what happens; never state a moral.",
  },
  {
    id: "8-10",
    label: "Ages 8–10",
    sentences: "Short and long, mixed",
    works: "A quest with a small twist, a friendship, a feeling named and handled",
    skip: "Cliffhangers, sad endings, anything they'd lie awake thinking about",
    rule: "Mix short and longer sentences. Richer vocabulary and some dialogue. A small quest with one twist the reader doesn't see coming, a friendship, and a feeling the main character names and works through. Nothing left unresolved.",
  },
];

export const AGE_BY_ID: Record<AgeBandId, AgeBand> = Object.fromEntries(AGE_BANDS.map((a) => [a.id, a])) as Record<AgeBandId, AgeBand>;

export type StoryMinutes = 3 | 5 | 8;

export const STORY_LENGTHS: { minutes: StoryMinutes; label: string; words: number }[] = ([3, 5, 8] as const).map((minutes) => ({
  minutes,
  label: `${minutes} min`,
  words: wordsFor(minutes * 60, READ_ALOUD_WPM),
}));

export function lengthByMinutes(minutes: number): (typeof STORY_LENGTHS)[number] {
  return STORY_LENGTHS.find((l) => l.minutes === minutes) ?? STORY_LENGTHS[1];
}

export type ThemeId = "none" | "brave" | "kind" | "sharing" | "new-things" | "feelings" | "the-dark" | "missing";

/** Optional gentle theme. Shown through the plot, never stated as a moral. */
export const STORY_THEMES: { id: ThemeId; label: string; rule: string }[] = [
  { id: "none", label: "No theme, just a story", rule: "No lesson. A warm, simple story." },
  { id: "brave", label: "Being brave", rule: "The main character feels scared of something small, tries anyway and finds it was alright." },
  { id: "kind", label: "Kindness", rule: "The main character notices someone who needs help and helps without being asked." },
  { id: "sharing", label: "Sharing", rule: "The main character has something they don't want to share and discovers sharing makes it better." },
  { id: "new-things", label: "Trying new things", rule: "The main character is unsure about something new (a food, a place, a friend) and ends up liking it." },
  { id: "feelings", label: "Big feelings", rule: "The main character has a big feeling (cross, sad, worried), names it and calms down with a simple trick like slow breaths." },
  { id: "the-dark", label: "The dark and bedtime", rule: "The main character finds out the night is friendly: quiet sounds, stars, someone keeping watch." },
  { id: "missing", label: "Missing someone", rule: "The main character misses someone who is away and finds a way to feel close to them before sleep." },
];

export const THEME_BY_ID: Record<ThemeId, (typeof STORY_THEMES)[number]> = Object.fromEntries(STORY_THEMES.map((t) => [t.id, t])) as Record<
  ThemeId,
  (typeof STORY_THEMES)[number]
>;

/**
 * The wind-down shape every story follows. Energy rises to a gentle peak in
 * the middle, then falls further than where it started, so the story ends
 * calmer than it began. `share` is the rough part of the story; `energy` is
 * 0–1 for the page's curve.
 */
export const STORY_SHAPE: { id: string; name: string; share: number; energy: number; job: string; rule: string }[] = [
  {
    id: "settle",
    name: "Settle in",
    share: 0.15,
    energy: 0.35,
    job: "A cozy place, the hero and the end of a day.",
    rule: "Open somewhere warm and safe at the end of the day. Introduce the main character in one or two sentences.",
  },
  {
    id: "wish",
    name: "A small wish",
    share: 0.2,
    energy: 0.5,
    job: "One thing the hero wants or worries about.",
    rule: "Give the main character one small wish or worry. Nothing dangerous.",
  },
  {
    id: "adventure",
    name: "Gentle adventure",
    share: 0.35,
    energy: 0.75,
    job: "The most exciting part, and it comes early.",
    rule: "The most exciting part of the story, still gentle: a journey, a discovery, a problem solved. This is the peak, so it must happen before the last third.",
  },
  {
    id: "home",
    name: "Coming home",
    share: 0.15,
    energy: 0.4,
    job: "The wish is answered and everyone is safe.",
    rule: "Resolve the wish or worry completely. Everyone is safe and back where they belong.",
  },
  {
    id: "sleep",
    name: "Falling asleep",
    share: 0.15,
    energy: 0.1,
    job: "Slow, soft, sleepy. The last line is the quietest.",
    rule: "Slow everything down: short sentences, soft sounds, things going still one by one, the main character falling asleep. The last line is the quietest line of the story.",
  },
];

export const STORY_TOPIC_MIN = 3;
export const STORY_TOPIC_MAX = 160;
export const CHILD_NAME_MAX = 30;

export type GeneratedStory = { title: string; paragraphs: string[] };

export function storyWords(story: GeneratedStory): number {
  return countWords(story.paragraphs.join(" "));
}

/** Read-aloud seconds at the calm pace. */
export function readAloudSeconds(story: GeneratedStory): number {
  return secondsFor(storyWords(story), READ_ALOUD_WPM);
}

/**
 * What the tool shows before the first run, and the generator's few-shot
 * example: a real 3-minute story for ages 5–7 on "being brave", written to the
 * same shape and rules the model gets.
 */
export const EXAMPLE_STORY_TOPIC = "A little lighthouse that's afraid of the dark";
export const EXAMPLE_STORY_AGE: AgeBandId = "5-7";
export const EXAMPLE_STORY_THEME: ThemeId = "brave";
export const EXAMPLE_STORY_MINUTES: StoryMinutes = 3;
export const EXAMPLE_STORY: GeneratedStory = {
  title: "The Lighthouse Who Was Afraid of the Dark",
  paragraphs: [
    "At the very end of a rocky island stood a small white lighthouse called Pip. Every evening the gulls flew home. The fishing boats came in. And the sky turned from orange, to pink, to blue.",
    "Pip had one job. When night came, Pip had to shine. But Pip had a secret. Pip was afraid of the dark.",
    "\"It's so big,\" Pip whispered to the old crab on the rocks. \"And I'm so small.\"",
    "The crab clicked his claws. \"Have you ever looked at what's out there?\" he asked.",
    "Pip had not. Every night, Pip squeezed his eyes shut and shone as hard as he could until morning.",
    "That night, a little boat was late. Pip could hear its tiny engine somewhere out on the water. Putt, putt, putt. Pip's light wobbled. Then Pip took a big breath and opened his eyes.",
    "The dark was not empty at all. There were stars, more than Pip could count. The moon had laid a silver path across the sea. A seal popped up her round head and blinked at him.",
    "Pip looked and looked. A jellyfish glowed like a tiny lantern. A sleepy whale blew a soft spray up at the moon. Nobody out there was scary. Everybody was just getting ready for bed. And far away was the little boat, looking for the way home.",
    "Pip turned his light toward it. Slowly, slowly, the boat followed the beam. Past the rocks. Around the point. Into the quiet harbor.",
    "A girl in a yellow coat waved up from the deck. \"Thank you, lighthouse!\" she called. Pip glowed warm, all the way to the top.",
    "After that, Pip kept his eyes open every night. He watched the stars come out, one by one. He listened to the waves. Hush, hush, hush.",
    "The crab tucked himself under his rock. The seal floated on her back. The gulls put their heads under their wings.",
    "And Pip shone, soft and steady, a little light in the big, kind dark. Hush, hush, hush. Goodnight, Pip. Goodnight, sea.",
  ],
};

/** Hand-off brief for the faceless create form (?brief=): the story, cut down to a short narrated video. */
export function storyBrief(story: GeneratedStory, age: AgeBandId): string {
  return [
    `A calm bedtime story video for children ${AGE_BY_ID[age].label.toLowerCase()}, adapted from the story below.`,
    "Keep the main character, the gentle adventure and the sleepy ending. Soft, warm illustrated scenes, nothing scary, and a slow, quiet last line.",
    "",
    story.title,
    "",
    ...story.paragraphs,
  ].join("\n");
}

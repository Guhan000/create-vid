// Genres, lengths, endings, the five-beat plot and the example story for the
// free AI Story Generator (/tools/ai-story-generator). The API prompt, the
// tool UI and the tool page all read from here, so what the page explains is
// what the model is told to do. Kids' bedtime stories are a separate tool
// (./bedtime-stories.ts); this one is for teens and adults, capped at PG-13.
// Relative imports only: the blog Remotion bundle (OG card) uses this file.

import { countWords } from "./shorts-script";
import { NARRATOR_WPM, secondsFor } from "./speech-time";

export type GenreId = "fantasy" | "scifi" | "mystery" | "horror" | "thriller" | "romance" | "comedy" | "drama" | "adventure" | "fable";

export type Genre = {
  id: GenreId;
  label: string;
  /** What a reader of this genre is promised, for the page table. */
  promise: string;
  /** The usual way AI (and people) get it wrong, for the page table. */
  trap: string;
  /** Instruction for the model. */
  rule: string;
};

export const GENRES: Genre[] = [
  {
    id: "fantasy",
    label: "Fantasy",
    promise: "A world with one clear rule of magic, and a cost for using it",
    trap: "A chosen one, a prophecy and three paragraphs of invented place names",
    rule: "Build the world through one or two concrete details, not exposition. Magic has one clear rule and a real cost. No chosen ones, prophecies or dark lords. Invent at most two names for places or things.",
  },
  {
    id: "scifi",
    label: "Sci-fi",
    promise: "One changed thing about the world, followed all the way to what it does to people",
    trap: "Technobabble, and a twist where it was a simulation all along",
    rule: "Change one thing about the world (a technology, a discovery, a law) and follow what it does to ordinary people. Explain the science in a sentence at most. Never end with 'it was a simulation' or 'they were the aliens'.",
  },
  {
    id: "mystery",
    label: "Mystery",
    promise: "A question in the first lines and an answer the reader could have guessed",
    trap: "A solution that depends on a clue the reader never saw",
    rule: "Pose a clear question in the opening paragraph. Plant every clue the solution needs where the reader can see it, at least one of them early and in plain sight. The answer must feel surprising and fair.",
  },
  {
    id: "horror",
    label: "Horror",
    promise: "Dread that builds from something ordinary going slightly wrong",
    trap: "Gore instead of fear, and a monster explained until it stops being scary",
    rule: "Start from something ordinary that is slightly wrong and let dread build. Keep the threat mostly unseen and never fully explain it. Fear, not gore: no graphic injuries or torture (PG-13).",
  },
  {
    id: "thriller",
    label: "Thriller",
    promise: "A clock, a threat and a hero who has to act before they're ready",
    trap: "Villain monologues and a hero who wins by luck",
    rule: "Give the main character a deadline and a concrete threat from the first paragraph. Every scene raises the stakes or shrinks the time. The hero wins (or loses) through a choice they make, never luck. Violence stays PG-13.",
  },
  {
    id: "romance",
    label: "Romance",
    promise: "Two people, one reason they shouldn't work, and the moment they choose to anyway",
    trap: "Instant perfect love with nothing standing in the way",
    rule: "Two adult characters with a real reason they shouldn't end up together. Show the attraction through small specific moments and dialogue. Keep it clean: a kiss at most, nothing sexual.",
  },
  {
    id: "comedy",
    label: "Comedy",
    promise: "A small problem that keeps getting bigger because of the hero's own choices",
    trap: "Random jokes that don't come from the situation",
    rule: "Start from a small, relatable problem and escalate it, each step caused by the main character's own decisions. The humor comes from the situation and the characters, not puns or random jokes. Land a final payoff that calls back to the opening.",
  },
  {
    id: "drama",
    label: "Drama",
    promise: "An ordinary person facing one hard choice about someone they love",
    trap: "Characters who explain their feelings in speeches",
    rule: "An ordinary person in a realistic setting facing one hard choice about a relationship. Feelings are shown through actions, objects and what people don't say. No speeches explaining emotions.",
  },
  {
    id: "adventure",
    label: "Adventure",
    promise: "A journey with a goal, a map's worth of obstacles and a hero changed by the end",
    trap: "A list of obstacles that don't connect",
    rule: "A clear goal, a journey toward it and two or three obstacles that each get harder and force a different skill. The hero ends the story changed by what it cost to get there.",
  },
  {
    id: "fable",
    label: "Fable",
    promise: "A short tale with animals or objects that leaves a lesson you can feel",
    trap: "A moral stated in the last line like a lecture",
    rule: "A short tale whose main characters are animals, objects or forces of nature with one human trait each. The lesson comes through what happens. Never state the moral outright at the end.",
  },
];

export const GENRE_BY_ID: Record<GenreId, Genre> = Object.fromEntries(GENRES.map((g) => [g.id, g])) as Record<GenreId, Genre>;

export type LengthId = "narration" | "flash" | "short" | "long";

/** Narration is one minute at the CreatVid narrator pace, so the story fits one video. */
export const STORY_LENGTHS: { id: LengthId; label: string; words: number; use: string }[] = [
  { id: "narration", label: "1-min narration", words: NARRATOR_WPM, use: "A voiceover for one Short, TikTok or Reel" },
  { id: "flash", label: "Flash fiction", words: 500, use: "Read in two minutes; a writing prompt or a post" },
  { id: "short", label: "Short story", words: 1000, use: "A full arc with room for dialogue" },
  { id: "long", label: "Long read", words: 1500, use: "More scenes and a slower build" },
];

export function lengthById(id: string): (typeof STORY_LENGTHS)[number] {
  return STORY_LENGTHS.find((l) => l.id === id) ?? STORY_LENGTHS[1];
}

export type PovId = "third" | "first" | "second";

export const POVS: { id: PovId; label: string; rule: string }[] = [
  { id: "third", label: "Third person", rule: "Third person past tense, staying close to the main character." },
  { id: "first", label: "First person", rule: "First person past tense, told by the main character." },
  { id: "second", label: "Second person", rule: "Second person present tense ('you'), so the reader is the main character." },
];

export const POV_BY_ID: Record<PovId, (typeof POVS)[number]> = Object.fromEntries(POVS.map((p) => [p.id, p])) as Record<PovId, (typeof POVS)[number]>;

export type EndingId = "twist" | "happy" | "bittersweet" | "open" | "dark";

export const ENDINGS: { id: EndingId; label: string; rule: string }[] = [
  { id: "twist", label: "Twist", rule: "End on a twist that changes the meaning of what came before. Plant at least two clues for it earlier so it feels earned on a second read." },
  { id: "happy", label: "Happy", rule: "The main character gets what they need, though maybe not what they first wanted, and pays something real for it." },
  { id: "bittersweet", label: "Bittersweet", rule: "The main character wins something important and loses something important. End on an image, not a summary." },
  { id: "open", label: "Open", rule: "Resolve the main question but leave one door open: the last line hints at what comes next without answering it." },
  { id: "dark", label: "Dark", rule: "The main character fails or the threat wins, as a result of a choice made earlier in the story. Unsettling, never gratuitous." },
];

export const ENDING_BY_ID: Record<EndingId, (typeof ENDINGS)[number]> = Object.fromEntries(ENDINGS.map((e) => [e.id, e])) as Record<EndingId, (typeof ENDINGS)[number]>;

/**
 * The plot shape every story follows: five beats, each a rough share of the
 * words, so a 150-word narration and a 1,500-word read both have a hook, a
 * turn and an ending. The page shows the same list.
 */
export const STORY_BEATS: { id: string; name: string; share: number; job: string; rule: string }[] = [
  {
    id: "hook",
    name: "Hook",
    share: 0.1,
    job: "A person in the middle of something, and one detail that's off.",
    rule: "Open on the main character in the middle of an action, with one specific detail that raises a question. No weather, no waking up, no 'once upon a time'.",
  },
  {
    id: "want",
    name: "Want",
    share: 0.2,
    job: "What they want, and what's in the way.",
    rule: "Make clear what the main character wants and what stands in the way, through what they do and say.",
  },
  {
    id: "turn",
    name: "Turn",
    share: 0.3,
    job: "A discovery or choice in the middle that changes the direction.",
    rule: "Around the middle, a discovery or decision turns the story in a direction the reader didn't expect.",
  },
  {
    id: "crisis",
    name: "Crisis",
    share: 0.25,
    job: "The worst moment, where it costs them something.",
    rule: "The worst moment: the main character has to choose, and the choice costs them something.",
  },
  {
    id: "ending",
    name: "Ending",
    share: 0.15,
    job: "What changed. The last line is the one people remember.",
    rule: "Show what changed, in the ending style asked for. Make the last line short and concrete, the line a reader would quote.",
  },
];

/** Phrases the model is told never to use, shown on the page too. */
export const BANNED_PHRASES = ["little did they know", "a chill ran down", "in a world where", "suddenly", "it was all a dream", "the air was thick with", "a testament to"];

export const STORY_IDEA_MIN = 3;
export const STORY_IDEA_MAX = 300;
export const CHARACTER_MAX = 80;

/** Original premises for "Surprise me", drawn in the browser (no AI call needed to pick one). */
export const STORY_PREMISES: { idea: string; genre: GenreId }[] = [
  { idea: "A lighthouse keeper on Lake Superior gets a radio call from a ship that sank fifty years ago", genre: "horror" },
  { idea: "A wedding DJ realizes every song request tonight is coming from the same phone, and the owner isn't on the guest list", genre: "mystery" },
  { idea: "The last human employee at a fully automated grocery store is told to train her replacement, which looks exactly like her", genre: "scifi" },
  { idea: "A retired magician has to perform one last trick to pay off his granddaughter's hospital bill", genre: "drama" },
  { idea: "A bakery in a small Vermont town sells bread that makes you remember one thing you forgot", genre: "fantasy" },
  { idea: "Two rival food truck owners get snowed in together at a Denver truck stop", genre: "romance" },
  { idea: "A substitute teacher discovers the class hamster has been taking attendance", genre: "comedy" },
  { idea: "A park ranger in Arizona finds footprints that start in the middle of the desert and lead to her own cabin", genre: "thriller" },
  { idea: "A fox convinces the whole forest that winter is canceled this year", genre: "fable" },
  { idea: "A teen and her estranged grandfather drive Route 66 to scatter her grandmother's ashes", genre: "adventure" },
  { idea: "Every night at 3:07 a.m., a smart speaker in an empty apartment starts reading a bedtime story", genre: "horror" },
  { idea: "A delivery driver keeps getting orders addressed to a house that burned down in 1998", genre: "mystery" },
  { idea: "In a city where everyone's lies appear as text above their heads, a politician gives a perfect speech", genre: "scifi" },
  { idea: "A man inherits his brother's dog and the dog clearly knows something about how his brother died", genre: "drama" },
  { idea: "A cartographer is hired to map a country that moves three miles every night", genre: "fantasy" },
  { idea: "A woman who writes fake online reviews for a living falls for the chef she's paid to destroy", genre: "romance" },
  { idea: "A man tries to return a sweater to a department store that closed 20 years ago and the clerk accepts it", genre: "comedy" },
  { idea: "A hostage negotiator realizes the voice on the phone is her own, recorded tomorrow", genre: "thriller" },
  { idea: "A river and a mountain argue about which of them is more patient", genre: "fable" },
  { idea: "Two kids build a raft to reach an island that only appears at low tide once a year", genre: "adventure" },
  { idea: "A night-shift nurse notices a patient who checks in every Tuesday and has no records", genre: "mystery" },
  { idea: "The first colonist born on Mars applies for a visa to visit Earth and is denied", genre: "scifi" },
  { idea: "A house-sitter finds a list on the fridge titled 'Things the house doesn't like'", genre: "horror" },
  { idea: "A high school janitor has secretly graded every student's homework for 30 years", genre: "drama" },
];

export type GeneratedStory = { title: string; logline: string; paragraphs: string[] };

export function storyWords(story: GeneratedStory): number {
  return countWords(story.paragraphs.join(" "));
}

/** Narration seconds at the CreatVid narrator pace. */
export function narrationSeconds(story: GeneratedStory): number {
  return secondsFor(storyWords(story), NARRATOR_WPM);
}

/**
 * What the tool shows before the first run, and the generator's few-shot
 * example: a ~410-word flash fiction drama with a twist, written to the same
 * beats and rules the model gets.
 */
export const EXAMPLE_IDEA = "A night-shift waitress wonders why the quiet man in booth six orders lemon pie every Friday and never eats it";
export const EXAMPLE_GENRE: GenreId = "drama";
export const EXAMPLE_LENGTH: LengthId = "flash";
export const EXAMPLE_POV: PovId = "third";
export const EXAMPLE_ENDING: EndingId = "twist";
export const EXAMPLE_STORY: GeneratedStory = {
  title: "Booth Six",
  logline: "A night-shift waitress finally asks why the man in booth six orders a slice of pie every Friday and never eats it.",
  paragraphs: [
    "Every Friday at 11:40 p.m., the man in booth six ordered the same thing: two eggs over hard, rye toast, black coffee and a slice of lemon pie he never touched. Maggie Lund had worked nights at Dot's Diner off Route 30 for three years, and he had never missed a Friday.",
    "He tipped exactly four dollars. He never took off his gray coat. And he always sat facing the door, like he was waiting for someone who was running late.",
    "\"You ever going to eat that pie?\" Maggie asked one night in February, topping off his cup.",
    "He looked at it as if he'd only just noticed it. \"It's not for me,\" he said. \"It's for whoever sits down.\"",
    "Nobody ever sat down.",
    "Maggie told Ray, the cook, who shrugged and said half the people on the night shift were waiting for something. But the pie bothered her. So the next Friday, when the man went to wash his hands, she picked up the slip of paper he always left folded under his saucer.",
    "It wasn't a receipt. It was a page torn from a pocket calendar, March 1999, with one Friday circled in pencil and a name written beside it. Maggie.",
    "The coffee pot hit the counter hard enough that Ray looked up. In March 1999 she had been four years old. That was the spring her mother moved them to Pittsburgh, the spring her father stopped being a person and became a photo in a kitchen drawer: a tall man in a gray coat, squinting into the sun.",
    "When the man came back, she was sitting in booth six, across from the lemon pie.",
    "He stopped in the aisle. Neither of them said anything. The jukebox clicked between songs.",
    "\"Your mom said you liked lemon,\" he said finally. \"I didn't know if that was still true.\"",
    "\"How long?\" Her voice came out smaller than she wanted. \"How long have you been sitting here?\"",
    "\"Since your first shift.\" He turned his cup a quarter turn, then back. \"I didn't know how to start. Every Friday I told myself, if she sits down, I'll tell her.\"",
    "Three years of Fridays. Three years of four-dollar tips and a man facing the door, waiting for someone who was already in the room.",
    "Maggie picked up the fork. \"It's still true,\" she said. \"Sit down, Dad.\"",
    "He sat. And for the first time in twenty-seven years, they shared a slice of pie.",
  ],
};

/** Hand-off brief for the faceless create form (?brief=): the story, narrated as one short video. */
export function storyVideoBrief(story: GeneratedStory, genre: GenreId): string {
  return [
    `A narrated ${GENRE_BY_ID[genre].label.toLowerCase()} story video, adapted from the story below.`,
    "Open on the hook line, keep the turn and the ending, and finish on the story's last line.",
    "",
    story.title,
    "",
    ...story.paragraphs,
  ]
    .join("\n")
    .slice(0, BRIEF_MAX);
}

/** Stays under the create form's 10,000-character prompt limit (lib/video-script/limits.ts). */
const BRIEF_MAX = 9_000;

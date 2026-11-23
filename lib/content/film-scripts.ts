import { AI_FILM_MAX_SHOT_SECONDS, AI_FILM_MIN_SHOT_SECONDS, defaultShotCount, dialogueWordBudget } from "@/lib/ai-film/timing";

// Content and shared logic for the free Short Film Script Generator
// (/tools/short-film-script-generator). Client-safe: the page, the generator
// UI and the server route all read from here, so the rules the model is given
// and the rules the page explains are the same list.
//
// Timing comes from AI Film itself (lib/ai-film/timing.ts): shots are whole
// seconds from 5 to 15, a film's shots add up to exactly 30, 60 or 90 seconds,
// and a line gets 1.6 words a second after 1.5 s of lead-in and lead-out. So a
// script from this tool fits the film CreatVid makes from it.

export const FILM_IDEA_MIN = 8;
export const FILM_IDEA_MAX = 400;

export type FilmGenreId = "comedy" | "drama" | "thriller" | "horror" | "romance" | "scifi" | "fantasy" | "family";

export const FILM_GENRES: { id: FilmGenreId; label: string; rule: string }[] = [
  { id: "comedy", label: "Comedy", rule: "Two beats that build an expectation, a third that breaks it. The punch word ends the line, and the last shot is funny with the sound off." },
  { id: "drama", label: "Drama", rule: "One relationship under pressure. Nobody explains how they feel; it shows in what they do and what they don't say." },
  { id: "thriller", label: "Thriller", rule: "Someone wants something and the clock is running. Every shot raises the stakes or narrows the options." },
  { id: "horror", label: "Horror", rule: "Dread from something ordinary that's slightly wrong. Show less than you could. No gore." },
  { id: "romance", label: "Romance", rule: "Two people, one thing in the way. The turn is a small gesture, not a speech." },
  { id: "scifi", label: "Sci-fi", rule: "One change to the world, shown through a person dealing with it. No exposition dumps." },
  { id: "fantasy", label: "Fantasy", rule: "One magical rule, set up early and paid off at the end. Grounded reactions to impossible things." },
  { id: "family", label: "Family", rule: "Warm, funny, safe for every age. Gentle stakes, a kind ending, no peril that lingers." },
];

export const FILM_GENRE_BY_ID = Object.fromEntries(FILM_GENRES.map((g) => [g.id, g])) as Record<FilmGenreId, (typeof FILM_GENRES)[number]>;

export type FilmEndingId = "twist" | "punchline" | "cliffhanger" | "happy" | "bittersweet";

export const FILM_ENDINGS: { id: FilmEndingId; label: string; rule: string }[] = [
  { id: "twist", label: "Twist", rule: "The last shot reveals something that changes what the earlier shots meant. Plant it early so it's fair." },
  { id: "punchline", label: "Punchline", rule: "End on the funniest line or reaction, then cut. Nothing after the laugh." },
  { id: "cliffhanger", label: "Cliffhanger", rule: "Stop one beat before the answer, with a clear question the next episode will answer." },
  { id: "happy", label: "Happy", rule: "The character gets what they wanted, or something better, earned by a choice they made." },
  { id: "bittersweet", label: "Bittersweet", rule: "They get something and lose something. End on a quiet image, not a line explaining it." },
];

export const FILM_ENDING_BY_ID = Object.fromEntries(FILM_ENDINGS.map((e) => [e.id, e])) as Record<FilmEndingId, (typeof FILM_ENDINGS)[number]>;

/** Visual styles that exist in CreatVid's style picker (lib/video-styles/catalog.ts), so the look carries over. */
export const FILM_LOOKS = ["Cinematic", "Realistic", "3D Animated", "Claymotion", "Anime", "Film Noir"] as const;
export type FilmLook = (typeof FILM_LOOKS)[number];

export type FilmSeconds = 30 | 60 | 90;

export const FILM_LENGTHS: { seconds: FilmSeconds; shots: number; use: string }[] = [
  { seconds: 30, shots: defaultShotCount(30), use: "One scene, one turn. The right size for a skit or a first episode" },
  { seconds: 60, shots: defaultShotCount(60), use: "A scene with a setup, a complication and a payoff" },
  { seconds: 90, shots: defaultShotCount(90), use: "Two short scenes, or one with a second turn. Clears TikTok's one-minute pay bar" },
];

export const FILM_CAST_SIZES = [1, 2, 3] as const;
export type FilmCastSize = (typeof FILM_CAST_SIZES)[number];

/** Most words a line can have in a shot of this length (the budget AI Film uses). */
export function lineBudget(seconds: number): number {
  return dialogueWordBudget(seconds);
}

/** The line budget for every shot length AI Film can make, for the page's table. */
export const BUDGET_ROWS = Array.from({ length: AI_FILM_MAX_SHOT_SECONDS - AI_FILM_MIN_SHOT_SECONDS + 1 }, (_, i) => {
  const seconds = AI_FILM_MIN_SHOT_SECONDS + i;
  return { seconds, words: dialogueWordBudget(seconds) };
});

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export type FilmCastMember = { name: string; look: string };

export type FilmShot = {
  seconds: number;
  /** Camera framing: "Wide", "Close-up", "Over the shoulder"... */
  framing: string;
  action: string;
  /** Who speaks in this shot, or "" for no dialogue. One speaker per shot. */
  speaker: string;
  /** How the line is said: "whispering", "deadpan". */
  delivery: string;
  line: string;
  sound: string;
};

export type GeneratedFilmScript = {
  title: string;
  logline: string;
  look: FilmLook;
  cast: FilmCastMember[];
  shots: FilmShot[];
};

/** Start and end second of each shot. */
export function shotTimes(shots: FilmShot[]): { start: number; end: number }[] {
  let t = 0;
  return shots.map((s) => {
    const start = t;
    t += s.seconds;
    return { start, end: t };
  });
}

export function scriptSeconds(script: GeneratedFilmScript): number {
  return script.shots.reduce((sum, s) => sum + s.seconds, 0);
}

/**
 * The script as one AI Film prompt: cast lines to keep word for word, then
 * every shot with its length, action, quoted line and sound. AI Film reads
 * quoted text as dialogue, so lines are always in straight quotes.
 */
export function filmPrompt(script: GeneratedFilmScript, aspect = "9:16"): string {
  const times = shotTimes(script.shots);
  const lines = [
    `${script.title}. ${script.logline}`,
    `Look: ${script.look}, ${aspect}, about ${scriptSeconds(script)} seconds.`,
    "",
    "Cast (keep each description exactly the same in every shot):",
    ...script.cast.map((c) => `- ${c.name}: ${c.look}`),
    "",
    ...script.shots.map((s, i) => {
      const said = s.line ? ` ${s.speaker}${s.delivery ? `, ${s.delivery}` : ""}: "${s.line}"` : " No dialogue.";
      const sound = s.sound ? ` Sound: ${s.sound}` : "";
      return `Shot ${i + 1} (${times[i].start}-${times[i].end}s). ${s.framing}: ${s.action}${said}${sound}`;
    }),
  ];
  return lines.join("\n");
}

/** Plain-text script for copying: readable on its own, outside CreatVid. */
export function scriptText(script: GeneratedFilmScript): string {
  const times = shotTimes(script.shots);
  return [
    script.title.toUpperCase(),
    script.logline,
    `Look: ${script.look}`,
    "",
    "CAST",
    ...script.cast.map((c) => `${c.name}: ${c.look}`),
    "",
    ...script.shots.flatMap((s, i) => [
      `SHOT ${i + 1} · ${times[i].start}-${times[i].end}s · ${s.framing}`,
      s.action,
      s.line ? `${s.speaker.toUpperCase()}${s.delivery ? ` (${s.delivery})` : ""}: "${s.line}"` : "(no dialogue)",
      s.sound ? `Sound: ${s.sound}` : "",
      "",
    ]),
  ]
    .join("\n")
    .trim();
}

/* ── Example (shown before the first run, and to the model as the quality bar) ── */

export const EXAMPLE_IDEA = "A taco truck owner in Austin gets a one-star review that's secretly a compliment, from her rival across the lot";
export const EXAMPLE_GENRE: FilmGenreId = "comedy";
export const EXAMPLE_ENDING: FilmEndingId = "punchline";
export const EXAMPLE_SECONDS: FilmSeconds = 30;
export const EXAMPLE_CAST: FilmCastSize = 2;
export const EXAMPLE_LOOK: FilmLook = "Cinematic";

export const EXAMPLE_SCRIPT: GeneratedFilmScript = {
  title: "One Star",
  logline: "Rosa's taco truck gets a one-star review that reads like a love letter, and she knows exactly who wrote it.",
  look: "Cinematic",
  cast: [
    { name: "Rosa", look: "a woman in her forties, black hair in a high bun, mustard-yellow apron over a white T-shirt, small gold hoop earrings" },
    { name: "Marcus", look: "a broad man in his fifties, short gray beard, red ball cap, white chef's jacket with a burger patch on the chest" },
  ],
  shots: [
    {
      seconds: 5,
      framing: "Wide",
      action: "A sunny Austin parking lot at lunchtime. A yellow taco truck has a long line; across the lot, a red burger truck has no line at all.",
      speaker: "",
      delivery: "",
      line: "",
      sound: "sizzling grill, chatter, distant traffic",
    },
    {
      seconds: 6,
      framing: "Close-up",
      action: "Inside the yellow truck, Rosa frowns at her phone, reading a review.",
      speaker: "Rosa",
      delivery: "confused",
      line: "One star. ‘Ruined all other tacos.’",
      sound: "the grill hissing behind her",
    },
    {
      seconds: 7,
      framing: "Over the shoulder",
      action: "She taps the reviewer's photo: a red ball cap. She slowly raises her eyes across the lot.",
      speaker: "Rosa",
      delivery: "deadpan",
      line: "Marcus.",
      sound: "the chatter fades to silence",
    },
    {
      seconds: 6,
      framing: "Medium shot",
      action: "Marcus, at his burger truck window, is caught mid-bite of one of her tacos, salsa in his beard.",
      speaker: "Marcus",
      delivery: "mouth full",
      line: "It's for research.",
      sound: "a single crunch",
    },
    {
      seconds: 6,
      framing: "Medium shot",
      action: "Rosa leans out of her window, smiles sweetly and holds up a second taco. Cut to black.",
      speaker: "Rosa",
      delivery: "sweetly",
      line: "Research is four dollars.",
      sound: "a cash register ding",
    },
  ],
};

/** Original premises for Surprise me: one person, one want, one problem. */
export const FILM_PREMISES: { idea: string; genre: FilmGenreId; ending: FilmEndingId }[] = [
  { idea: "A substitute teacher realizes the class pet hamster has been grading the homework", genre: "comedy", ending: "punchline" },
  { idea: "A night-shift nurse keeps getting calls from a room that's been empty for a year", genre: "horror", ending: "cliffhanger" },
  { idea: "Two strangers reach for the last Thanksgiving turkey at a grocery store and refuse to let go", genre: "comedy", ending: "twist" },
  { idea: "A retired astronaut teaches her grandson to ride a bike in a Houston cul-de-sac", genre: "family", ending: "happy" },
  { idea: "A getaway driver's car won't start because his mom put the child lock on", genre: "thriller", ending: "punchline" },
  { idea: "A wedding DJ realizes the couple's first-dance song is about the bride's ex", genre: "drama", ending: "bittersweet" },
  { idea: "A delivery robot falls for the vending machine outside a Chicago office tower", genre: "romance", ending: "happy" },
  { idea: "A town wakes up and every clock is exactly one hour different, except at the diner", genre: "scifi", ending: "cliffhanger" },
  { idea: "A dragon applies for a job at a fire department and aces the interview", genre: "fantasy", ending: "twist" },
  { idea: "A teenager teaches her grandfather to text, and his first message goes to the wrong person", genre: "comedy", ending: "twist" },
  { idea: "A lighthouse keeper on the Maine coast spots a ship that sank in 1898", genre: "horror", ending: "twist" },
  { idea: "A food critic secretly cries at a gas station burrito and the cashier sees it", genre: "drama", ending: "happy" },
];

/** Words that make AI scripts easy to spot; the model is told to avoid them. */
export const FILM_BANNED_PHRASES = ["little did they know", "a chill ran down", "in a world where", "suddenly", "it was as if", "unbeknownst"];

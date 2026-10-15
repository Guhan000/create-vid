// Speaking paces, word counting and platform limits for the free Words to
// Minutes Calculator (/tools/words-to-minutes-calculator). The tool, its page,
// its preview and the blog blocks that time passages all read from here.
// Relative imports only: the blog Remotion bundle (OG card) uses this file.
import { SCRIPT_LENGTHS } from "./shorts-script";
import { RULES as TIKTOK_RULES } from "./tiktok-pay";

export type PaceId = "calm" | "presenter" | "narrator" | "audiobook" | "fast";

export type Pace = {
  id: PaceId;
  label: string;
  wpm: number;
  /** What this pace sounds like, one line. */
  use: string;
  /** Where the number comes from. */
  basis: string;
};

/** Words per minute the CreatVid script writer budgets for a narrated Short (148 words in 60s). */
export const NARRATOR_WPM = SCRIPT_LENGTHS.find((l) => l.id === 60)!.words.target;

export const PACES: Pace[] = [
  {
    id: "calm",
    label: "Calm",
    wpm: 120,
    use: "Prayers, meditations, bedtime stories",
    basis: "Rule of thumb for slow, deliberate reading with room to breathe.",
  },
  {
    id: "presenter",
    label: "Presenter",
    wpm: 135,
    use: "Talks, sermons, presentations",
    basis: "Lincoln's 272-word Gettysburg Address took about two minutes: roughly 136 words a minute.",
  },
  {
    id: "narrator",
    label: "Shorts narrator",
    wpm: NARRATOR_WPM,
    use: "Narrated Shorts, TikToks and Reels",
    basis: `CreatVid's script writer budgets ${NARRATOR_WPM} words for a 60-second narrated Short.`,
  },
  {
    id: "audiobook",
    label: "Audiobook",
    wpm: 155,
    use: "Audiobooks, long narration, documentaries",
    basis: "ACX (Audible's production platform) estimates about 9,300 words per finished hour: 155 a minute.",
  },
  {
    id: "fast",
    label: "Fast",
    wpm: 170,
    use: "Hype Shorts, recaps, ads",
    basis: "Rule of thumb for an energetic read. Faster than this and listeners start missing words.",
  },
];

export const DEFAULT_PACE: PaceId = "narrator";
export const WPM_MIN = 80;
export const WPM_MAX = 220;

/** Average adult silent reading rate for non-fiction (Brysbaert, 2019). */
export const SILENT_READING_WPM = 238;
/** Average adult reading-aloud rate across 77 studies (Brysbaert, 2019). */
export const ORAL_READING_WPM = 183;

export function paceById(id: string | undefined): Pace | undefined {
  return PACES.find((p) => p.id === id);
}

/* ── Counting spoken words ───────────────────────────────────────────── */

const ONES = 20; // one…nineteen are single words

/** Spoken words in a whole number below 1,000 ("one hundred forty-two" = 3; hyphenated compounds count once). */
function underThousand(n: number): number {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return (hundreds ? 2 : 0) + (rest ? 1 : 0);
}

/** Spoken words in a whole number, read the long way ("1,250,000" → "one million two hundred fifty thousand" = 6). */
export function integerWords(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 1;
  if (n === 0) return 1;
  if (n < ONES) return 1;
  let words = 0;
  let group = 0;
  let rest = Math.floor(n);
  while (rest > 0) {
    const chunk = rest % 1000;
    if (chunk) words += underThousand(chunk) + (group > 0 ? 1 : 0);
    rest = Math.floor(rest / 1000);
    group++;
  }
  return words;
}

/**
 * Spoken words for one numeric token as people actually say it:
 * years in pairs ("1858" → "eighteen fifty-eight"), decimals digit by digit
 * ("3.14" → "three point one four"), plus "percent" and the currency word.
 */
export function numberTokenWords(token: string): number {
  const currency = /^[$£€]/.test(token) ? 1 : 0;
  const percent = /%$/.test(token) ? 1 : 0;
  const scale = /\d(?:k|m|bn|b)$/i.test(token) ? 1 : 0;
  const core = token.replace(/^[$£€]/, "").replace(/(?:st|nd|rd|th|%|k|m|bn|b)$/i, "");
  const [intPart, decPart] = core.replace(/,/g, "").split(".");
  const int = Number(intPart || "0");
  let words: number;
  if (!core.includes(",") && /^\d{4}$/.test(intPart) && !decPart && int >= 1100 && int <= 2099 && !currency && !percent && !scale) {
    // Year-style: 1858 → eighteen fifty-eight, 1900 → nineteen hundred,
    // 1805 → eighteen oh five, 2005 → two thousand five
    const lo = int % 100;
    words = int >= 2000 && int < 2010 ? integerWords(int) : lo > 0 && lo < 10 ? 3 : 2;
  } else {
    words = integerWords(int);
  }
  if (decPart) words += 1 + decPart.length;
  return words + currency + percent + scale;
}

const TOKEN = /[$£€]?\d[\d,]*(?:\.\d+)?(?:st|nd|rd|th|%|bn|k|m|b)?(?![A-Za-z])|[A-Za-zÀ-ɏ]+(?:['’][A-Za-zÀ-ɏ]+)*/g;
const PAUSE = /\[\s*pause(?:\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?)?\s*\]/gi;
const DIRECTION = /\[[^\]]*\]/g;

/** Seconds of explicit [pause] / [pause 2s] markers in a piece of text. */
export function pauseSeconds(text: string): number {
  let total = 0;
  for (const m of text.matchAll(PAUSE)) total += m[1] ? Number(m[1]) : 1;
  return total;
}

/** Text with [pause] markers and [stage directions] removed: what actually gets spoken. */
export function spokenText(text: string): string {
  return text.replace(PAUSE, " ").replace(DIRECTION, " ");
}

/** Spoken words: written words, with numbers counted the way they're read aloud. */
export function countSpokenWords(text: string): { words: number; written: number; numbers: number } {
  let words = 0;
  let written = 0;
  let numbers = 0;
  for (const [token] of spokenText(text).matchAll(TOKEN)) {
    written++;
    if (/\d/.test(token)) {
      numbers++;
      words += numberTokenWords(token);
    } else {
      words++;
    }
  }
  return { words, written, numbers };
}

/* ── Timing ──────────────────────────────────────────────────────────── */

export function secondsFor(words: number, wpm: number): number {
  return wpm > 0 ? (words / wpm) * 60 : 0;
}

export function wordsFor(seconds: number, wpm: number): number {
  return Math.round((seconds / 60) * wpm);
}

export type TimedLine = { text: string; words: number; start: number; end: number };

export type ScriptTiming = {
  words: number;
  written: number;
  numbers: number;
  lines: TimedLine[];
  pauses: number;
  seconds: number;
};

/**
 * Times a script line by line at a steady pace. `linePause` is the beat added
 * between lines (seconds); [pause] markers add their own time where they sit.
 */
export function timeScript(text: string, wpm: number, linePause = 0): ScriptTiming {
  const rawLines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const lines: TimedLine[] = [];
  let at = 0;
  let words = 0;
  let written = 0;
  let numbers = 0;
  let pauses = 0;
  rawLines.forEach((line, i) => {
    const c = countSpokenWords(line);
    const marker = pauseSeconds(line);
    const gap = i > 0 ? linePause : 0;
    const start = at + gap;
    const end = start + secondsFor(c.words, wpm) + marker;
    words += c.words;
    written += c.written;
    numbers += c.numbers;
    pauses += marker + gap;
    at = end;
    const shown = spokenText(line).replace(/\s+/g, " ").trim();
    if (shown || marker) lines.push({ text: shown || "[pause]", words: c.words, start, end });
  });
  return { words, written, numbers, lines, pauses, seconds: at };
}

/** "0:48", "12:05", "1:02:30" */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** "48 seconds", "2 min 15 sec", "1 hr 4 min" */
export function spokenDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h} hr${m ? ` ${m} min` : ""}`;
  return `${m} min${sec ? ` ${sec} sec` : ""}`;
}

/** Parses "90", "1:30", "1:02:30" or "2m" into seconds; null when it can't. */
export function parseDuration(input: string): number | null {
  const t = input.trim().toLowerCase();
  if (!t) return null;
  if (/^\d+(\.\d+)?\s*(s|sec|secs|seconds?)?$/.test(t)) return Number.parseFloat(t);
  if (/^\d+(\.\d+)?\s*(m|min|mins|minutes?)$/.test(t)) return Number.parseFloat(t) * 60;
  if (/^\d+(\.\d+)?\s*(h|hr|hrs|hours?)$/.test(t)) return Number.parseFloat(t) * 3600;
  if (/^\d+(:\d{1,2}){1,2}$/.test(t)) return t.split(":").map(Number).reduce((acc, n) => acc * 60 + n, 0);
  return null;
}

/* ── Where a length fits ─────────────────────────────────────────────── */

export type LengthCheck = { id: string; label: string; ok: boolean; note: string };

export const LIMITS = {
  shortsMax: 180,
  reelsMax: 180,
  tiktokRewardsMin: TIKTOK_RULES.minSeconds,
  midrollMin: 480,
} as const;

export function lengthChecks(seconds: number): LengthCheck[] {
  return [
    {
      id: "shorts",
      label: "YouTube Shorts",
      ok: seconds <= LIMITS.shortsMax,
      note: seconds <= LIMITS.shortsMax ? "Under the 3-minute limit" : `${clock(seconds - LIMITS.shortsMax)} over the 3-minute limit`,
    },
    {
      id: "reels",
      label: "Instagram Reels",
      ok: seconds <= LIMITS.reelsMax,
      note: seconds <= LIMITS.reelsMax ? "Under the 3-minute limit" : `${clock(seconds - LIMITS.reelsMax)} over the 3-minute limit`,
    },
    {
      id: "tiktok",
      label: "TikTok Creator Rewards",
      ok: seconds >= LIMITS.tiktokRewardsMin,
      note: seconds >= LIMITS.tiktokRewardsMin ? "Over 1 minute, so it can earn" : `${clock(LIMITS.tiktokRewardsMin - seconds)} short of the 1-minute minimum`,
    },
    {
      id: "midroll",
      label: "YouTube mid-roll ads",
      ok: seconds >= LIMITS.midrollMin,
      note: seconds >= LIMITS.midrollMin ? "8 minutes or longer, so mid-rolls are allowed" : "Long videos only: 8 minutes or more",
    },
  ];
}

/** The CreatVid video length a narration word count fits (30, 60 or 90 seconds), if any. */
export function creatvidFit(words: number): (typeof SCRIPT_LENGTHS)[number] | null {
  return SCRIPT_LENGTHS.find((l) => words >= l.words.min && words <= l.words.max) ?? null;
}

/* ── Reference tables on the tool page ───────────────────────────────── */

/** Paces shown as columns in the reference tables: calm, narrator, fast. */
export const TABLE_PACES: PaceId[] = ["calm", "narrator", "fast"];
export const WORD_ROWS = [50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000];
export const LENGTH_ROWS = [15, 30, 45, 60, 90, 120, 180, 300, 480, 600, 900, 1200, 1800, 3600];

/** Well-known texts with their real word counts (KJV for scripture, counted with countSpokenWords). */
export const TIMED_TEXTS: { name: string; words: number; note: string }[] = [
  { name: "John 3:16 (KJV)", words: 25, note: "A one-verse Short with room for a hook" },
  { name: "Numbers 6:24–26, the priestly blessing (KJV)", words: 32, note: "Fits a 15-second clip read calmly" },
  { name: "Psalm 117, the shortest psalm (KJV)", words: 33, note: "Fits a 15-second clip read calmly" },
  { name: "1 Corinthians 13:4–7 (KJV)", words: 54, note: "A 30-second Short with a line of context" },
  { name: "The Lord's Prayer, Matthew 6:9–13 (KJV)", words: 66, note: "About 30 seconds at any pace" },
  { name: "Psalm 23 (KJV)", words: 118, note: "Under a minute, even read slowly" },
  { name: "The Gettysburg Address", words: 272, note: "Lincoln took about 2 minutes, around 136 words a minute" },
];

export const SOURCES = {
  brysbaert: {
    label: "Brysbaert (2019), How many words do we read per minute? Journal of Memory and Language",
    href: "https://doi.org/10.1016/j.jml.2019.104047",
  },
  acx: {
    label: "ACX Help: How long will my narrated audiobook be?",
    href: "https://help.acx.com/s/article/how-long-will-my-narrated-audiobook-be",
  },
  gettysburg: {
    label: "U.S. Government Publishing Office, Ben's Guide: Gettysburg Address facts and figures",
    href: "https://bensguide.gpo.gov/gettysburg-address-facts-and-figures",
  },
  midroll: {
    label: "YouTube Help: Manage mid-roll ad breaks in long videos",
    href: "https://support.google.com/youtube/answer/6175006",
  },
  tiktok: {
    label: "TikTok: Creator Rewards Program terms (US)",
    href: "https://www.tiktok.com/legal/page/global/creator-rewards-program-us/en",
  },
} as const;

/** What the tool shows before anyone types: a narrated Short, one beat per line, with a direction and a pause. */
export const EXAMPLE_TEXT = `In November 1863, thousands of people stood in a cemetery at Gettysburg and listened to a speech that lasted two hours.
It was given by Edward Everett, one of the most celebrated speakers in America, and almost nobody can quote a line of it today.
[show Lincoln rising from his chair] Then the president stood up. Abraham Lincoln spoke 272 words. It took him about two minutes.
[pause]
He didn't describe the battle. He talked about what the country was for, and what the living still owed the dead.
The next day, Everett wrote to him. He said he wished he had come as near to the central idea of the occasion in two hours as Lincoln had in two minutes.
Two hours, forgotten. Two minutes, carved into the wall of the Lincoln Memorial.`;

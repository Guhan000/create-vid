// Content for "How to Make Talking Object Videos" (/blog/how-to-make-talking-object-videos):
// the worked 30-second script and its beat timing. The post's timeline block
// reads from here and times the script with the Words to Minutes Calculator's
// own function, so the script and its timing can't disagree.
// Relative imports only: the blog Remotion bundle may import this file.
import { NARRATOR_WPM, timeScript, type TimedLine } from "./speech-time";

export type BitBeat = {
  tag: "Hook" | "Turn" | "Beat" | "Lesson" | "Punch";
  /** What this beat has to do, one line. */
  job: string;
  line: string;
};

/** The piggy bank bit from the post: one money tip, told by the object that sees your spending. */
export const PIGGY_BANK_BIT: BitBeat[] = [
  { tag: "Hook", job: "Who's talking, and that it's about you", line: "I'm your piggy bank. We need to talk." },
  { tag: "Turn", job: "The complaint only this object could make", line: "I've seen your bank app. Every payday you drop five dollars in me. By Thursday, you shake it back out." },
  { tag: "Beat", job: "One specific example the viewer can picture", line: "Tuesday it was coffee. Wednesday, a 'treat yourself' that came in three colors." },
  { tag: "Lesson", job: "The useful part, said plainly", line: "Here's the fix: move the money the minute you get paid, before you see it in your account." },
  { tag: "Punch", job: "End in character, on a laugh", line: "Do that for a month and I'll finally be heavy. Dramatic. Proud. Slightly round." },
];

export type TimedBeat = BitBeat & Pick<TimedLine, "words" | "start" | "end">;

/** Each beat's words and start/end second, at the Shorts narrator pace by default. */
export function timeBit(bit: BitBeat[], wpm: number = NARRATOR_WPM): { beats: TimedBeat[]; words: number; seconds: number } {
  const timing = timeScript(bit.map((b) => b.line).join("\n"), wpm);
  const beats = bit.map((beat, i) => {
    const line = timing.lines[i];
    return { ...beat, words: line.words, start: line.start, end: line.end };
  });
  return { beats, words: timing.words, seconds: timing.seconds };
}

/** The whole bit as one paste-ready script. */
export const PIGGY_BANK_SCRIPT = PIGGY_BANK_BIT.map((b) => b.line).join("\n");

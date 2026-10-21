// MDX blocks for the fake text story videos post. Registered in mdx-components.tsx.

/* ── Five story shapes ───────────────────────────────────────────────── */

const SHAPES: { n: string; name: string; opener: string; twist: string; why: string }[] = [
  {
    n: "01",
    name: "The wrong number",
    opener: "hey it's Dana from the interview!! did you get the offer email too?",
    twist: "Last message: who the stranger really is, or who they were trying to reach.",
    why: "Two people who don't know each other have to explain themselves, so the setup writes itself.",
  },
  {
    n: "02",
    name: "The confession",
    opener: "I need to tell you something before you hear it from Mom",
    twist: "Spread over the last three messages, one piece at a time.",
    why: "Every reply is a delay. Viewers stay because the confession hasn't landed yet.",
  },
  {
    n: "03",
    name: "The creepy one",
    opener: "why are you standing in the kitchen with the lights off",
    twist: "Second to last message. The last one is a short scare that keeps the loop going.",
    why: "The fear comes from what the sender knows. No monster needed.",
  },
  {
    n: "04",
    name: "The comeback",
    opener: "Since you're \"too busy\" for my party, I'm returning your gift",
    twist: "The final reply. One line, no emoji, then the video ends.",
    why: "Viewers can see the win coming and stay for the exact wording.",
  },
  {
    n: "05",
    name: "The misunderstanding",
    opener: "Did you tell him yet? He deserves to know before Friday",
    twist: "Last message: what the conversation was really about.",
    why: "The viewer guesses wrong along with one of the characters, then laughs at themselves.",
  },
];

export function ChatShapes(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {SHAPES.map((s) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={s.n} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5" style={{ margin: 0 }}>
            <span className="flex items-baseline gap-3">
              <span className="font-mono text-label font-semibold text-cv-accent">{s.n}</span>
              <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{s.name}</span>
            </span>
            <span className="self-start rounded-2xl rounded-bl-md bg-cv-bg-elevated px-4 py-2 text-body text-cv-text-primary">{s.opener}</span>
            <span className="text-body text-cv-text-secondary">{s.why}</span>
            <span className="mt-auto border-t border-cv-border pt-2 text-caption text-cv-text-tertiary">{s.twist}</span>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Five shapes most text stories follow, each with an opening message you can adapt. The bubble is the first frame of the video, so it doubles as the hook.
      </figcaption>
    </figure>
  );
}

/* ── The worked example, timed ───────────────────────────────────────── */

/** Seconds to read a message: a fixed beat to notice it, plus reading at ~4 words a second (≈240 wpm). */
const NOTICE_S = 0.8;
const WORDS_PER_S = 4;
/** The typing bubble before each of their replies, as the generator's ZIP adds it. */
const TYPING_S = 0.8;
/** The last message stays up longer so the twist can land before the video ends. */
const FINAL_EXTRA_S = 1.5;

const CHAT: { from: "me" | "them"; text: string }[] = [
  { from: "them", text: "Is this still the number for the blue house on Alder Street?" },
  { from: "me", text: "who's asking" },
  { from: "them", text: "I grew up there. We moved out in 2004" },
  { from: "them", text: "Does the third porch step still creak?" },
  { from: "me", text: "lol yes. how do you know that" },
  { from: "them", text: "I hid something under it when I was nine" },
  { from: "me", text: "ok that's a little creepy" },
  { from: "them", text: "It's a tin box. My dad and I hid it the summer before he died" },
  { from: "me", text: "give me ten minutes" },
  { from: "me", text: "found it. rusted shut. there's writing on the lid" },
  { from: "them", text: "What does it say?" },
  { from: "me", text: "\"for when you're ready\"" },
  { from: "them", text: "I wasn't, for twenty years. I think I am now" },
  { from: "me", text: "porch light's on. come get it" },
];

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function timedChat(): { from: "me" | "them"; text: string; words: number; typing: number; hold: number; at: number }[] {
  let at = 0;
  return CHAT.map((m, i) => {
    const typing = m.from === "them" ? TYPING_S : 0;
    const hold = NOTICE_S + words(m.text) / WORDS_PER_S + (i === CHAT.length - 1 ? FINAL_EXTRA_S : 0);
    const row = { ...m, words: words(m.text), typing, hold, at: at + typing };
    at += typing + hold;
    return row;
  });
}

function clock(s: number): string {
  const whole = Math.floor(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** The example chat in the generator's "Paste a script" format, ready to copy. */
export function ChatScript(): React.ReactElement {
  const script = CHAT.map((m) => `${m.from === "me" ? "Me" : "Alder"}: ${m.text}`).join("\n");
  return (
    <figure className="flex flex-col gap-3">
      <pre className="overflow-x-auto rounded-lg border border-cv-border bg-cv-bg-surface p-5 font-mono text-caption leading-relaxed text-cv-text-primary">{script}</pre>
      <figcaption className="text-caption text-cv-text-tertiary">
        The full example in the fake text generator&apos;s script format: &ldquo;Me:&rdquo; for your side, the contact&apos;s name for theirs. Paste it under Paste a script to see the frames.
      </figcaption>
    </figure>
  );
}

export function ChatTimer(): React.ReactElement {
  const rows = timedChat();
  const last = rows[rows.length - 1];
  const total = last.at + last.hold;
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th style={{ minWidth: "15rem" }}>Message</th>
              <th>Words</th>
              <th>Typing</th>
              <th>Hold</th>
              <th>On screen at</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="font-mono text-cv-text-tertiary">{i + 1}</td>
                <td>
                  <span className="mr-2 font-mono text-caption uppercase text-cv-text-tertiary">{r.from === "me" ? "Me" : "Them"}</span>
                  {r.text}
                </td>
                <td className="font-mono">{r.words}</td>
                <td className="font-mono">{r.typing ? `${r.typing.toFixed(1)}s` : "–"}</td>
                <td className="font-mono">{r.hold.toFixed(1)}s</td>
                <td className="font-mono">{clock(r.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Hold = {NOTICE_S}s to notice the new bubble + words ÷ {WORDS_PER_S} to read it, with a {TYPING_S}s typing frame before each of their replies and {FINAL_EXTRA_S}s extra on the last message. The whole chat runs {Math.round(total)} seconds, a good length for a text story Short.
      </figcaption>
    </figure>
  );
}

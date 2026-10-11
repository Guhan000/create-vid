import type { ChatData, ChatMessage, Sender } from "./ChatScreen";

export const MAX_MESSAGES = 40;
export const MAX_MESSAGE_CHARS = 400;
export const MAX_SCRIPT_CHARS = 8000;

let counter = 0;
export function messageId(): string {
  counter += 1;
  return `m${Date.now().toString(36)}${counter}`;
}

const thread = (lines: [Sender, string][]): ChatMessage[] => lines.map(([from, text], i) => ({ id: `p${i}`, from, text }));

export const DEFAULT_CHAT: ChatData = {
  contact: "Landlord",
  avatar: null,
  theme: "light",
  myColor: "blue",
  clock: "9:41",
  battery: 72,
  dayLabel: "Today 9:38 PM",
  receipt: "read",
  receiptTime: "9:40 PM",
  typing: true,
  messages: thread([
    ["them", "Hi, just a heads up. Someone's coming to fix the heater tomorrow at 9"],
    ["me", "Great, thank you! It's been freezing"],
    ["them", "He'll need to get into the basement too"],
    ["me", "We don't have a basement"],
    ["them", "The door behind the washing machine"],
    ["me", "There's no door behind the washing machine"],
    ["them", "Pull it out"],
    ["me", "..."],
    ["me", "Why is there a door"],
  ]),
};

/** Ready-made stories for the Example button. Only the conversation and contact change. */
export const EXAMPLE_CHATS: Pick<ChatData, "contact" | "messages" | "typing" | "receipt" | "dayLabel" | "receiptTime">[] = [
  {
    contact: "Jake",
    dayLabel: "Today 1:12 AM",
    receipt: "delivered",
    receiptTime: "",
    typing: false,
    messages: thread([
      ["me", "Did you eat my leftover pizza"],
      ["them", "define eat"],
      ["me", "Jake"],
      ["them", "it was looking at me"],
      ["me", "It had my name on the box"],
      ["them", "i thought that was the pizza's name"],
      ["me", "You owe me a pizza"],
    ]),
  },
  {
    contact: "Dad",
    dayLabel: "Yesterday 6:02 PM",
    receipt: "read",
    receiptTime: "6:05 PM",
    typing: false,
    messages: thread([
      ["them", "How do I make the text bigger on this phone"],
      ["me", "Settings, Display, Text Size"],
      ["them", "OK THANK YOU"],
      ["me", "Dad you turned on caps lock, not text size"],
      ["them", "I KNOW"],
      ["them", "I LIKE IT"],
    ]),
  },
  {
    contact: "Unknown",
    dayLabel: "Today 3:17 AM",
    receipt: "read",
    receiptTime: "3:18 AM",
    typing: true,
    messages: thread([
      ["them", "Are you awake"],
      ["me", "Who is this"],
      ["them", "Your kitchen light is on"],
      ["me", "I live alone. It's off."],
      ["them", "Not anymore"],
    ]),
  },
];

/**
 * Parses a pasted script, one message per line: "Me: text" / "Them: text" /
 * "Name: text". "Me" and "I" are you; any other name is the other person (the
 * first one becomes the contact if none is set). Lines without a name continue
 * as a new message from the previous sender.
 */
export function parseScript(script: string): { messages: ChatMessage[]; contact: string | null } {
  const messages: ChatMessage[] = [];
  let contact: string | null = null;
  let last: Sender = "them";
  for (const raw of script.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^([^:]{1,24}):\s*(.*)$/.exec(line);
    let from: Sender = last;
    let text = line;
    if (m && !/^https?$/i.test(m[1].trim())) {
      const name = m[1].trim();
      text = m[2].trim();
      if (/^(me|i|you \(me\))$/i.test(name)) {
        from = "me";
      } else {
        from = "them";
        if (!contact && !/^them$/i.test(name)) contact = name;
      }
    }
    if (!text) continue;
    messages.push({ id: messageId(), from, text: text.slice(0, MAX_MESSAGE_CHARS) });
    last = from;
    if (messages.length >= MAX_MESSAGES) break;
  }
  return { messages, contact };
}

/** The conversation as a script, the same format parseScript reads. */
export function toScript(data: ChatData): string {
  const name = data.contact.trim() || "Them";
  return data.messages.map((m) => `${m.from === "me" ? "Me" : name}: ${m.text}`).join("\n");
}

/** Text sent to the gameplay create page when someone turns the chat into a video. */
export function chatToBrief(data: ChatData): string {
  const name = data.contact.trim() || "someone";
  return [`A text-message story between me and ${name}. Narrate it as a story, keeping the twist for the end:`, toScript(data)].join("\n\n").slice(0, 1500);
}

// design-tokens-ignore-file: mock of a phone messaging screen; its colors are content, not CreatVid UI.
//
// Text-message conversation in a generic phone messaging layout. Pure inline
// styles and relative imports only, so the same component renders in the
// tool's live preview, in its PNG/ZIP export and in Remotion (remotion/blog/),
// which has neither Tailwind nor the "@/" alias.
//
// Drawn at a fixed 360 x 640 CSS px (9:16), so a 3x export is exactly
// 1080 x 1920, a full vertical video frame.

export const SCREEN_WIDTH = 360;
export const SCREEN_HEIGHT = 640;

export type ChatTheme = "light" | "dark";
export type BubbleColor = "blue" | "green";
export type Receipt = "none" | "delivered" | "read";
export type Sender = "me" | "them";

export type ChatMessage = { id: string; from: Sender; text: string };

export type ChatData = {
  contact: string;
  /** Data URL or remote URL; falls back to initials. */
  avatar: string | null;
  theme: ChatTheme;
  myColor: BubbleColor;
  /** Status bar clock, e.g. "9:41". */
  clock: string;
  /** 0-100. */
  battery: number;
  /** Centered label above the messages, e.g. "Today 9:38 PM". Empty hides it. */
  dayLabel: string;
  /** Shown under the last message when it's yours. */
  receipt: Receipt;
  /** Text under "Read", e.g. "9:40 PM". */
  receiptTime: string;
  /** Typing bubble on their side after the last message. */
  typing: boolean;
  messages: ChatMessage[];
};

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const PALETTE = {
  light: {
    screen: "#FFFFFF",
    bar: "rgba(246,246,248,0.96)",
    barBorder: "rgba(0,0,0,0.12)",
    text: "#000000",
    meta: "#8A8A8E",
    theirs: "#E9E9EB",
    theirsText: "#000000",
    link: "#007AFF",
    avatarFrom: "#A7ADBA",
    avatarTo: "#868B96",
    dots: "#8E8E93",
  },
  dark: {
    screen: "#000000",
    bar: "rgba(22,22,24,0.96)",
    barBorder: "rgba(255,255,255,0.14)",
    text: "#FFFFFF",
    meta: "#8D8D93",
    theirs: "#262628",
    theirsText: "#FFFFFF",
    link: "#0A84FF",
    avatarFrom: "#6C717C",
    avatarTo: "#4D5159",
    dots: "#8D8D93",
  },
} as const;

const MINE = {
  blue: { light: "#007AFF", dark: "#0A84FF" },
  green: { light: "#34C759", dark: "#30D158" },
} as const;

/** "Sam Lee" → "SL", "mom" → "M". */
export function initials(name: string): string {
  const parts = name
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function StatusBar({ clock, battery, color }: { clock: string; battery: number; color: string }): React.ReactElement {
  const level = Math.max(0, Math.min(100, battery));
  return (
    <div style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 26px 0 30px" }}>
      <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", color }}>{clock}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {/* signal */}
        <svg width="17" height="11" viewBox="0 0 17 11" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={i * 4.5} y={8 - i * 2.6} width="3" height={3 + i * 2.6} rx="0.8" fill={color} />
          ))}
        </svg>
        {/* wifi */}
        <svg width="15" height="11" viewBox="0 0 15 11" aria-hidden>
          <path d="M7.5 2.2c2.2 0 4.2.8 5.7 2.2l1.1-1.1A9.6 9.6 0 0 0 7.5.6 9.6 9.6 0 0 0 .7 3.3l1.1 1.1a8.1 8.1 0 0 1 5.7-2.2Z" fill={color} />
          <path d="M7.5 5.3c1.3 0 2.5.5 3.5 1.3l1.1-1.1a6.6 6.6 0 0 0-9.2 0L4 6.6c1-.8 2.2-1.3 3.5-1.3Z" fill={color} />
          <path d="M9.9 7.7 7.5 10.1 5.1 7.7a3.4 3.4 0 0 1 4.8 0Z" fill={color} />
        </svg>
        {/* battery */}
        <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden>
          <rect x="0.5" y="0.5" width="22" height="11" rx="3.2" fill="none" stroke={color} strokeOpacity="0.4" />
          <rect x="2" y="2" width={Math.max(1.5, 19 * (level / 100))} height="8" rx="1.8" fill={level <= 20 ? "#FF3B30" : color} />
          <path d="M24 4v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill={color} fillOpacity="0.4" />
        </svg>
      </div>
    </div>
  );
}

function Header({ data, p }: { data: ChatData; p: (typeof PALETTE)[ChatTheme] }): React.ReactElement {
  const name = data.contact.trim() || "Unknown";
  const ini = initials(name);
  return (
    <div style={{ position: "relative", padding: "2px 16px 9px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      {/* back chevron */}
      <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden style={{ position: "absolute", left: 14, top: 12 }}>
        <path d="M10 2 2 10l8 8" fill="none" stroke={p.link} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: "50%",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(180deg, ${p.avatarFrom}, ${p.avatarTo})`,
        }}
      >
        {data.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- user upload (data URL), exported to PNG
          <img src={data.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : ini ? (
          <span style={{ fontSize: 19, fontWeight: 600, color: "#FFFFFF", letterSpacing: "0.01em" }}>{ini}</span>
        ) : (
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
            <circle cx="13" cy="9" r="5.2" fill="#FFFFFF" />
            <path d="M3.5 24c.8-5 4.6-8 9.5-8s8.7 3 9.5 8Z" fill="#FFFFFF" />
          </svg>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 3, maxWidth: 240 }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: p.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
        <svg width="6" height="10" viewBox="0 0 6 10" aria-hidden>
          <path d="m1 1 4 4-4 4" fill="none" stroke={p.meta} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

/** The curled tail on the last bubble of a group. Drawn for "me" (right); mirrored for "them". */
function Tail({ color, side }: { color: string; side: Sender }): React.ReactElement {
  return (
    <svg
      width="10"
      height="17"
      viewBox="0 0 10 17"
      aria-hidden
      style={{
        position: "absolute",
        bottom: 0,
        ...(side === "me" ? { right: -6 } : { left: -6, transform: "scaleX(-1)" }),
      }}
    >
      <path d="M0 0v17h10C6 16.3 2.4 13.2 2.4 0Z" fill={color} />
    </svg>
  );
}

function Bubble({ msg, tail, color, textColor, gapTop }: { msg: ChatMessage; tail: boolean; color: string; textColor: string; gapTop: number }): React.ReactElement {
  const mine = msg.from === "me";
  const r = 18;
  return (
    <div style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start", marginTop: gapTop }}>
      <div
        style={{
          position: "relative",
          maxWidth: "74%",
          padding: "7px 12px 8px",
          borderRadius: tail ? (mine ? `${r}px ${r}px 5px ${r}px` : `${r}px ${r}px ${r}px 5px`) : r,
          background: color,
          color: textColor,
          fontSize: 16,
          lineHeight: 1.3,
          letterSpacing: "-0.01em",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
        }}
      >
        {msg.text || " "}
        {tail ? <Tail color={color} side={msg.from} /> : null}
      </div>
    </div>
  );
}

function TypingBubble({ color, dots }: { color: string; dots: string }): React.ReactElement {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 10 }}>
      <div style={{ position: "relative", display: "flex", gap: 4, padding: "12px 14px", borderRadius: "18px 18px 18px 5px", background: color }}>
        {[0.5, 0.75, 1].map((o) => (
          <span key={o} style={{ width: 8, height: 8, borderRadius: "50%", background: dots, opacity: o }} />
        ))}
        <Tail color={color} side="them" />
      </div>
    </div>
  );
}

function Thread({ data, upTo, typing }: { data: ChatData; upTo: number; typing: boolean }): React.ReactElement {
  const p = PALETTE[data.theme];
  const mine = MINE[data.myColor][data.theme];
  const shown = data.messages.slice(0, Math.max(0, upTo));
  const last = shown[shown.length - 1];
  const showReceipt = data.receipt !== "none" && last?.from === "me" && !typing;
  return (
    <div style={{ display: "flex", flexDirection: "column", padding: "0 14px 12px" }}>
      {data.dayLabel.trim() ? (
        <div style={{ textAlign: "center", fontSize: 11, fontWeight: 500, color: p.meta, margin: "10px 0 6px" }}>{data.dayLabel.trim()}</div>
      ) : null}
      {shown.map((m, i) => {
        const prev = shown[i - 1];
        const next = shown[i + 1];
        // A bubble ends its group (and gets the tail) when the next one is from the other side,
        // or it's the last bubble and no typing indicator follows on the same side.
        const endsGroup = !next ? !(typing && m.from === "them") : next.from !== m.from;
        return (
          <Bubble
            key={m.id}
            msg={m}
            tail={endsGroup}
            color={m.from === "me" ? mine : p.theirs}
            textColor={m.from === "me" ? "#FFFFFF" : p.theirsText}
            gapTop={!prev ? 4 : prev.from === m.from ? 2 : 10}
          />
        );
      })}
      {typing ? <TypingBubble color={p.theirs} dots={p.dots} /> : null}
      {showReceipt ? (
        <div style={{ textAlign: "right", fontSize: 11, fontWeight: 500, color: p.meta, marginTop: 3, paddingRight: 4 }}>
          {data.receipt === "read" ? (
            <>
              <span style={{ fontWeight: 600 }}>Read</span>
              {data.receiptTime.trim() ? ` ${data.receiptTime.trim()}` : ""}
            </>
          ) : (
            "Delivered"
          )}
        </div>
      ) : null}
    </div>
  );
}

export type ChatScreenProps = {
  data: ChatData;
  /** "screen": full 9:16 phone screen. "bubbles": transparent, messages only, height fits content. */
  mode?: "screen" | "bubbles";
  /** How many messages to show (for step-by-step exports). Defaults to all. */
  upTo?: number;
  /** Overrides data.typing (step exports add a typing frame before a reply). */
  typing?: boolean;
};

export function ChatScreen({ data, mode = "screen", upTo, typing }: ChatScreenProps): React.ReactElement {
  const p = PALETTE[data.theme];
  const count = upTo ?? data.messages.length;
  const isTyping = typing ?? data.typing;

  if (mode === "bubbles") {
    return (
      <div style={{ width: SCREEN_WIDTH, fontFamily: FONT, background: "transparent", WebkitFontSmoothing: "antialiased" }}>
        <Thread data={{ ...data, dayLabel: "" }} upTo={count} typing={isTyping} />
      </div>
    );
  }

  return (
    <div
      style={{
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        background: p.screen,
        fontFamily: FONT,
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <div style={{ background: p.bar, borderBottom: `0.5px solid ${p.barBorder}`, flexShrink: 0 }}>
        <StatusBar clock={data.clock} battery={data.battery} color={p.text} />
        <Header data={data} p={p} />
      </div>
      {/* Newest messages stay in view, like a chat scrolled to the bottom. */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", overflow: "hidden" }}>
        <Thread data={data} upTo={count} typing={isTyping} />
      </div>
      {/* compose bar */}
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "6px 12px 22px" }}>
        <span
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: data.theme === "light" ? "#E9E9EB" : "#262628",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <path d="M7 1v12M1 7h12" stroke={p.meta} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        <span
          style={{
            flex: 1,
            height: 34,
            borderRadius: 17,
            border: `1px solid ${p.barBorder}`,
            display: "flex",
            alignItems: "center",
            padding: "0 14px",
            fontSize: 15,
            color: p.meta,
          }}
        >
          Text Message
        </span>
      </div>
    </div>
  );
}

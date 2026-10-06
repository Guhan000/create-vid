// design-tokens-ignore-file: mock of a third-party post card; its colors are content, not CreatVid UI.
//
// Reddit-style post card. Pure inline styles and relative imports only, so the
// same component renders in the tool's live preview, in its PNG export and in
// Remotion (remotion/blog/), which has neither Tailwind nor the "@/" alias.

export type RedditTheme = "dark" | "light";

export type RedditPostData = {
  subreddit: string;
  username: string;
  /** Data URL or remote URL; falls back to a monogram. */
  avatar: string | null;
  timeAgo: string;
  title: string;
  body: string;
  showBody: boolean;
  upvotes: number;
  comments: number;
  awards: boolean;
  theme: RedditTheme;
};

const PALETTE = {
  dark: {
    bg: "#0E1113",
    border: "#2A3236",
    text: "#F2F4F5",
    body: "#C8D3D9",
    meta: "#8BA2AD",
    pill: "#1E2528",
  },
  light: {
    bg: "#FFFFFF",
    border: "#E5EBEE",
    text: "#0F1A1C",
    body: "#2A3C42",
    meta: "#576F76",
    pill: "#EAEDEF",
  },
} as const;

const UPVOTE = "#FF4500";
const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "IBM Plex Sans", Roboto, "Helvetica Neue", Arial, sans-serif';

/** 12400 → "12.4K", 1250000 → "1.3M". */
export function compactCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 1000) return String(Math.round(n));
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

function Monogram({ name, size }: { name: string; size: number }): React.ReactElement {
  const letter = (name.trim()[0] ?? "u").toUpperCase();
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "linear-gradient(135deg, #FF8A3D 0%, #FF4500 100%)",
        color: "#FFFFFF",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: size * 0.46,
        flexShrink: 0,
      }}
    >
      {letter}
    </span>
  );
}

function Pill({ bg, children }: { bg: string; children: React.ReactNode }): React.ReactElement {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        height: 32,
        padding: "0 12px",
        borderRadius: 999,
        background: bg,
        fontSize: 13,
        fontWeight: 600,
      }}
    >
      {children}
    </span>
  );
}

function ArrowUp({ color }: { color: string }): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <path d="M10 2.5 2.8 10.4h4.4V17h5.6v-6.6h4.4L10 2.5Z" fill={color} />
    </svg>
  );
}

function ArrowDown({ color }: { color: string }): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <path d="M10 17.5 2.8 9.6h4.4V3h5.6v6.6h4.4L10 17.5Z" fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function CommentIcon({ color }: { color: string }): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <path
        d="M10 2.5c-4.4 0-7.5 2.9-7.5 6.7 0 1.6.6 3 1.6 4.1L3.3 17l3.9-1.4c.9.3 1.8.4 2.8.4 4.4 0 7.5-2.9 7.5-6.8S14.4 2.5 10 2.5Z"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon({ color }: { color: string }): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
      <path d="M11 3.5 17 9l-6 5.5V11c-4 0-6.5 1-8 4 .5-4.5 3-7.5 8-8V3.5Z" fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function Awards(): React.ReactElement {
  // Three generic award medals - not Reddit's artwork.
  const medals = [
    ["#FFD635", "#F2A900"],
    ["#C8D3D9", "#8BA2AD"],
    ["#FF8A3D", "#E04A00"],
  ];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
      {medals.map(([a, b]) => (
        <svg key={a} width="18" height="18" viewBox="0 0 20 20" aria-hidden>
          <circle cx="10" cy="10" r="8" fill={b} />
          <circle cx="10" cy="10" r="5.5" fill={a} />
          <path d="m10 6.6 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3 1-2.1Z" fill={b} />
        </svg>
      ))}
    </span>
  );
}

export function RedditPostCard({
  post,
  width = 560,
  style,
}: {
  post: RedditPostData;
  width?: number;
  style?: React.CSSProperties;
}): React.ReactElement {
  const c = PALETTE[post.theme];
  const sub = post.subreddit.replace(/^r\//i, "").trim() || "AskReddit";
  const user = post.username.replace(/^u\//i, "").trim() || "throwaway";
  return (
    <div
      style={{
        width,
        maxWidth: "100%",
        boxSizing: "border-box",
        background: c.bg,
        color: c.text,
        border: `1px solid ${c.border}`,
        borderRadius: 18,
        padding: "18px 20px 16px",
        fontFamily: FONT,
        textAlign: "left",
        ...style,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {post.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- user-supplied data URL
          <img src={post.avatar} alt="" width={40} height={40} style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
        ) : (
          <Monogram name={user} size={40} />
        )}
        <div style={{ minWidth: 0, lineHeight: 1.25 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>r/{sub}</span>
            <span style={{ color: c.meta, fontWeight: 400, whiteSpace: "nowrap", flexShrink: 0 }}>· {post.timeAgo || "1h ago"}</span>
          </div>
          <div style={{ fontSize: 13, color: c.meta, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>u/{user}</div>
        </div>
        {post.awards ? (
          <span style={{ marginLeft: "auto" }}>
            <Awards />
          </span>
        ) : null}
      </div>

      <div style={{ marginTop: 12, fontSize: 20, fontWeight: 700, lineHeight: 1.3, wordBreak: "break-word" }}>
        {post.title || "Your post title"}
      </div>

      {post.showBody && post.body.trim() ? (
        <div
          style={{
            marginTop: 8,
            fontSize: 15,
            lineHeight: 1.5,
            color: c.body,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {post.body}
        </div>
      ) : null}

      <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Pill bg={c.pill}>
          <ArrowUp color={UPVOTE} />
          <span style={{ color: UPVOTE }}>{compactCount(post.upvotes)}</span>
          <ArrowDown color={c.meta} />
        </Pill>
        <Pill bg={c.pill}>
          <CommentIcon color={c.text} />
          {compactCount(post.comments)}
        </Pill>
        <Pill bg={c.pill}>
          <ShareIcon color={c.text} />
          Share
        </Pill>
      </div>
    </div>
  );
}

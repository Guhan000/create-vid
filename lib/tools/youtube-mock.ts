// design-tokens-ignore-file: third-party UI mock. These are YouTube's own page
// colors, so the thumbnail preview shows an image against the background it
// will really sit on, in both of YouTube's themes. Not part of CreatVid's palette.

export type MockTheme = "dark" | "light";

/** CSS custom properties for the mock, set inline on its root. */
export const YT_THEME: Record<MockTheme, React.CSSProperties> = {
  dark: {
    "--yt-bg": "#0F0F0F",
    "--yt-text": "#F1F1F1",
    "--yt-text-2": "#AAAAAA",
    "--yt-skeleton": "#272727",
    "--yt-chip": "#272727",
  } as React.CSSProperties,
  light: {
    "--yt-bg": "#FFFFFF",
    "--yt-text": "#0F0F0F",
    "--yt-text-2": "#606060",
    "--yt-skeleton": "#E5E5E5",
    "--yt-chip": "#F2F2F2",
  } as React.CSSProperties,
};

/** The duration badge looks the same in both themes. */
export const YT_BADGE: React.CSSProperties = { background: "rgba(0,0,0,0.8)", color: "#FFFFFF" };

/** Colors for the sample thumbnail shown before anyone uploads one. Illustration content. */
export const DEMO_THUMB = {
  from: "#0B3B4A",
  to: "#081521",
  glow: "rgba(64,196,214,0.35)",
  number: "#FFD43B",
  word: "#FFFFFF",
  heart: "#FF4D5E",
} as const;

import { AffonsoPixel } from "@/app/components/AffonsoPixel";
import { NavigationTiming } from "@/app/components/NavigationTiming";
import { PageLoadTiming } from "@/app/components/PageLoadTiming";
import { PostHogIdentity } from "@/app/components/PostHogIdentity";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/seo/site";
import { STALE_ASSET_GUARD_SCRIPT } from "@/lib/stale-deploy";
import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, JetBrains_Mono, Noto_Color_Emoji, Space_Grotesk } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#06060A", // design-tokens-ignore: browser chrome color = --cv-bg-deep
  colorScheme: "dark",
};

// Variable fonts: one self-hosted file per family covers every weight in use.
// Display and body use "optional": both are preloaded, so they're used whenever
// they arrive within ~100ms; on a slow first visit the page keeps the fallback
// instead of swapping mid-read, which re-wrapped hero headings (CLS 0.14 on
// /tools in field data, 0 in the lab with "optional").
const displayFont = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "optional" });
const bodyFont = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken-grotesk", display: "optional" });
const monoFont = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono", display: "swap" });
// Flag glyphs for language pickers and the landing language section (`font-cv-flag`).
// Windows ships no flag emoji; unicode-range limits the fetch to the flag chunk, and
// only pages that render a flag download it.
const flagFont = Noto_Color_Emoji({ weight: "400", subsets: ["emoji"], variable: "--font-cv-flag", display: "block", preload: false });

// Site-wide defaults. Pages override title/description/canonical/openGraph;
// Next merges openGraph shallowly, so pages that set it pass a full object.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "AI video generator",
    "faceless video generator",
    "AI UGC video generator",
    "AI avatar video",
    "3D talking character video",
    "gameplay video generator",
    "AI film generator",
    "AI video clip generator",
    "YouTube Shorts maker",
    "TikTok video maker",
    "Instagram Reels maker",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  formatDetection: { telephone: false, email: false, address: false },
  icons: {
    icon: [
      { url: "/favicons.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16.png", type: "image/png", sizes: "16x16" },
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [
      {
        url: "/apple-touch-icon.png",
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable} ${flagFont.variable}`}>
      <head>
        {/* After a deploy, reload once if this page's build CSS/JS no longer exists (lib/stale-deploy.ts). */}
        <script dangerouslySetInnerHTML={{ __html: STALE_ASSET_GUARD_SCRIPT }} />
      </head>
      <body className="antialiased">
        <PostHogIdentity />
        <NavigationTiming />
        <PageLoadTiming />
        <AffonsoPixel />
        {children}
      </body>
    </html>
  );
}

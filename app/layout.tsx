import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CreatVid — Faceless viral videos in minutes",
  description:
    "Create viral faceless videos in minutes. Script, voice, visuals, and export — built for channels that scale your brand.",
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
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}

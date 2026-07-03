import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CreatVid — Faceless viral videos in minutes",
  description:
    "Create viral faceless videos in minutes. Script, voice, visuals, and export — built for channels that scale your brand.",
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

"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";

const sizes = { sm: "size-6", md: "size-8", lg: "size-10", xl: "size-14" } as const;

/** Identity palette (globals.css --cv-avatar-*); the same person always gets the same one. */
const tones = [
  "bg-cv-avatar-1",
  "bg-cv-avatar-2",
  "bg-cv-avatar-3",
  "bg-cv-avatar-4",
  "bg-cv-avatar-5",
] as const;

function toneFor(seed: string): (typeof tones)[number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return tones[Math.abs(hash) % tones.length];
}

/** Initials from an email or display name: "guhan@x.com" → "GU", "Ada Lovelace" → "AL". */
export function initialsFor(nameOrEmail: string): string {
  const base = nameOrEmail.split("@")[0]?.trim() ?? "";
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (base.slice(0, 2) || "?").toUpperCase();
}

/**
 * Profile picture: the user's photo (Google sign-in) when available, else a
 * filled person glyph on a vivid identity gradient picked from their email.
 */
export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}): React.ReactElement {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(src) && !failed;

  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-white/15",
        showPhoto ? "bg-cv-bg-card" : toneFor(name),
        sizes[size],
        className,
      )}
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote OAuth avatars, tiny, no optimisation needed
        <img
          src={src ?? undefined}
          alt=""
          className="size-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 24 24" className="size-full translate-y-[8%]" focusable="false">
          <circle cx="12" cy="9" r="4.2" fill="white" fillOpacity="0.95" />
          <path d="M3.5 22.5c0-4.8 3.8-8.2 8.5-8.2s8.5 3.4 8.5 8.2z" fill="white" fillOpacity="0.95" />
        </svg>
      )}
    </span>
  );
}

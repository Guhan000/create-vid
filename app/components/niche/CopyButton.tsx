"use client";

import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/** Small icon button that copies `text`; shows a check for a moment after. */
export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }): React.ReactElement {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
      }}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md border border-cv-border text-cv-text-tertiary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        className,
      )}
    >
      {copied ? <Check className="size-4 text-cv-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </button>
  );
}

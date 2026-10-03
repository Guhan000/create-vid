"use client";

import * as Radix from "@radix-ui/react-tooltip";

/** Mount once near the root (dashboard shell). */
export function TooltipProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <Radix.Provider delayDuration={400} skipDelayDuration={200}>
      {children}
    </Radix.Provider>
  );
}

/** Short hint for icon-only controls and truncated text. Not for essential information. */
export function Tooltip({
  content,
  side = "top",
  children,
}: {
  content: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  children: React.ReactElement;
}): React.ReactElement {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{children}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="cv-animate-fade-in z-tooltip max-w-[240px] rounded-sm border border-cv-border-strong bg-cv-bg-elevated px-2 py-1 text-caption text-cv-text-primary shadow-popover"
        >
          {content}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

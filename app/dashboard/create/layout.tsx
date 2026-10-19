import { Noto_Color_Emoji } from "next/font/google";
import { CreateVideoTabs } from "../components/CreateVideoTabs";
import type { ReactElement, ReactNode } from "react";

/**
 * Flag glyphs for the narration language picker. Windows ships no flag emoji,
 * so the create flow brings its own; unicode-range keeps the runtime fetch to
 * the chunk that holds the flags.
 */
const flagFont = Noto_Color_Emoji({
  weight: "400",
  subsets: ["emoji"],
  variable: "--font-cv-flag",
  display: "block",
  preload: false,
});

export default function DashboardCreateLayout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <div className={`${flagFont.variable} flex min-h-0 min-w-0 flex-1 flex-col gap-5`}>
      <div className="shrink-0">
        <CreateVideoTabs />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

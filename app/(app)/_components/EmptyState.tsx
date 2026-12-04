import Link from "next/link";
import type { Icon } from "@phosphor-icons/react";
import { btnPrimary } from "./ui";
import { cn } from "@/lib/utils";

/** Empty screen: a filled icon, a title, one line and an optional next step. */
export function EmptyState({ icon: I, title, line, action }: { icon: Icon; title: string; line?: string; action?: { href: string; label: string } }) {
  return (
    <div className="mx-auto flex min-h-[64dvh] max-w-md flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <I size={44} weight="fill" className="text-st-text-3" />
      <div className="flex flex-col gap-2">
        <h1 className="st-title text-[28px]">{title}</h1>
        {line ? <p className="text-[15px] leading-relaxed text-st-text-2 [text-wrap:pretty]">{line}</p> : null}
      </div>
      {action ? (
        <Link href={action.href} className={cn(btnPrimary, `mt-1`)}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

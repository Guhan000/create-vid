import type { Icon } from "@phosphor-icons/react";

/** Minimal empty screen: icon + title (+ optional one line). */
export function EmptyState({ icon: I, title, line }: { icon: Icon; title: string; line?: string }) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <I size={40} weight="thin" className="text-st-text-3" />
      <h1 className="font-st-serif text-[34px] leading-tight">{title}</h1>
      {line ? <p className="text-[15px] text-st-text-2">{line}</p> : null}
    </div>
  );
}

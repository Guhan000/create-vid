"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { focusRing } from "./ui";

type Item = { id: string; label: React.ReactNode; href?: string; disabled?: boolean };

/**
 * Pill segments with a highlight that slides to the selected one. Items with
 * href are links (filters, tabs); without, they are radio buttons.
 */
export function Segmented({ id, label, items, value, onChange, size = "md" }: { id: string; label: string; items: Item[]; value: string; onChange?: (id: string) => void; size?: "sm" | "md" }) {
  const reduce = useReducedMotion();
  const h = size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-[13.5px]";
  const asRadio = items.every((i) => !i.href);
  return (
    <div role={asRadio ? "radiogroup" : undefined} aria-label={label} className="inline-flex w-fit max-w-full flex-none gap-0.5 overflow-x-auto rounded-xl border border-st-line bg-st-elevated p-1 [scrollbar-width:none]">
      {items.map((item) => {
        const on = item.id === value;
        const inner = (
          <>
            {on ? <motion.span layoutId={`seg-${id}`} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42 }} className="absolute inset-0 rounded-lg bg-st-active" /> : null}
            <span className="relative flex items-center gap-1.5">{item.label}</span>
          </>
        );
        const cls = `relative flex flex-none items-center whitespace-nowrap rounded-lg transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${h} ${focusRing} ${on ? "text-st-text" : "text-st-text-3 hover:text-st-text"}`;
        return item.href ? (
          <Link key={item.id} href={item.href} scroll={false} aria-current={on ? "page" : undefined} className={cls}>
            {inner}
          </Link>
        ) : (
          <button key={item.id} type="button" role="radio" aria-checked={on} disabled={item.disabled} onClick={() => onChange?.(item.id)} className={cls}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

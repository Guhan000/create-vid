"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, LockSimple } from "@phosphor-icons/react";

export const menuPanel = "st-pop studio-root z-[30] min-w-56 rounded-xl border border-st-line bg-st-elevated p-1 text-[14px] shadow-[0_20px_48px_rgba(0,0,0,0.55)]";

export type Option<T> = { id: T; label: string; hint?: string; icon?: React.ReactNode };

/** A pill's menu (Create box, Make page): one choice from a short list. */
export function OptionMenu<T extends string>({ label, value, options, onChange, locked, stacked, children }: { label: string; value: T; options: readonly Option<T>[]; onChange: (v: T) => void; locked?: (id: T) => boolean; /** Hint on its own line (longer descriptions). */ stacked?: boolean; children: React.ReactElement }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{children}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={menuPanel}>
          <Menu.Label className="px-2.5 pb-1 pt-1.5 text-[12px] text-st-text-3">{label}</Menu.Label>
          {options.map((o) => {
            const off = locked?.(o.id) ?? false;
            const on = o.id === value;
            return (
              <Menu.Item
                key={o.id}
                disabled={off}
                onSelect={() => onChange(o.id)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-st-hover data-[disabled]:opacity-45 ${stacked ? "max-w-[300px] py-2" : "h-9"} ${on ? "text-st-text" : "text-st-text-2"}`}
              >
                {o.icon ? <span className={`grid w-4 place-items-center ${on ? "text-st-gold" : "text-st-text-3"}`}>{o.icon}</span> : null}
                {stacked ? (
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span>{o.label}</span>
                    {o.hint ? <span className="text-[12px] leading-snug text-st-text-3">{o.hint}</span> : null}
                  </span>
                ) : (
                  <span className="flex-1 truncate">
                    {o.label}
                    {o.hint ? <span className="font-mono text-[12px] text-st-text-3"> {o.hint}</span> : null}
                  </span>
                )}
                {off ? <LockSimple size={14} weight="fill" /> : on ? <Check size={14} weight="bold" className="text-st-gold" /> : null}
              </Menu.Item>
            );
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}


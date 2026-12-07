"use client";

import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, Plus, UserCircle } from "@phosphor-icons/react";
import { menuPanel } from "./OptionMenu";

/** A saved character the Cast pill can pick (R3 · C3). */
export type CastChoice = { id: string; name: string; faceUrl: string | null };

export const MAX_CAST = 4;

/**
 * The Create box's Cast pill: pick up to 4 saved characters from the
 * library. The planner keeps their names, looks and voices.
 */
export function CastMenu({ characters, value, onChange, children }: { characters: CastChoice[]; value: string[]; onChange: (ids: string[]) => void; children: React.ReactElement }) {
  const full = value.length >= MAX_CAST;
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{children}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={6} className={`${menuPanel} max-h-[360px] overflow-y-auto`}>
          <Menu.Label className="flex items-center justify-between gap-3 px-2.5 pb-1 pt-1.5 text-[12px] text-st-text-3">
            <span>Cast</span>
            <span className="font-mono">
              {value.length} of {MAX_CAST}
            </span>
          </Menu.Label>
          {characters.length ? (
            characters.map((c) => {
              const on = value.includes(c.id);
              const off = !on && full;
              return (
                <Menu.CheckboxItem
                  key={c.id}
                  checked={on}
                  disabled={off}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(next) => onChange(next ? [...value, c.id] : value.filter((id) => id !== c.id))}
                  className={`flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-st-hover data-[disabled]:opacity-45 ${on ? "text-st-text" : "text-st-text-2"}`}
                >
                  {c.faceUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- R2 media
                    <img src={c.faceUrl} alt="" className="size-7 flex-none rounded-full object-cover" />
                  ) : (
                    <UserCircle size={28} weight="fill" className="flex-none text-st-text-3" />
                  )}
                  <span className="flex-1 truncate">{c.name}</span>
                  {on ? <Check size={14} weight="bold" className="text-st-gold" /> : null}
                </Menu.CheckboxItem>
              );
            })
          ) : (
            <p className="max-w-[260px] px-2.5 pb-2 pt-1 text-[13px] leading-snug text-st-text-2">Save characters in your library to cast them in any video.</p>
          )}
          <Menu.Separator className="my-1 h-px bg-st-line" />
          <Menu.Item asChild>
            <Link href="/library?tab=characters" className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover data-[highlighted]:text-st-text">
              <Plus size={14} weight="bold" />
              {characters.length ? "Manage characters" : "New character"}
            </Link>
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

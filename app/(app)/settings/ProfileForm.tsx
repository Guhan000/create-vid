"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignOut } from "@phosphor-icons/react";
import { block, btnPrimary, btnSecondary, focusRing as focus } from "../_components/ui";

export function ProfileForm({ name, email, image }: { name: string; email: string; image: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = value.trim();
    if (!next || next === name) return;
    setState("saving");
    const { authClient } = await import("@/lib/auth/client");
    const { error } = await authClient.updateUser({ name: next.slice(0, 80) });
    if (error) return setState("error");
    setState("saved");
    router.refresh();
  }

  async function signOut() {
    const { authClient } = await import("@/lib/auth/client");
    await authClient.signOut();
    window.location.assign("/");
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={save} className={`${block} flex flex-col`}>
        <div className="flex items-center gap-4 border-b border-st-line p-5 sm:p-6">
          <div className="grid size-14 flex-none place-items-center overflow-hidden rounded-full bg-st-gold text-[22px] font-semibold text-st-ink">
            {/* eslint-disable-next-line @next/next/no-img-element -- provider avatar, any host */}
            {image ? <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" /> : (name || email).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[16px] font-semibold">{name || email.split("@")[0]}</div>
            <div className="truncate text-[13px] text-st-text-3">{email}</div>
          </div>
        </div>
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <label className="flex max-w-md flex-col gap-2">
            <span className="text-[13px] text-st-text-2">Display name</span>
            <input
              value={value}
              maxLength={80}
              autoComplete="name"
              onChange={(e) => {
                setValue(e.target.value);
                setState("idle");
              }}
              className={`h-11 rounded-xl border border-st-line bg-st-surface px-3.5 text-[15px] text-st-text transition-colors hover:border-st-line-strong ${focus}`}
            />
          </label>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={state === "saving" || !value.trim() || value.trim() === name} className={btnPrimary}>
              {state === "saving" ? "Saving…" : "Save changes"}
            </button>
            <span role="status" className="text-[13px] text-st-text-3">
              {state === "saved" ? <span className="text-st-success">Saved</span> : state === "error" ? <span className="text-st-danger">Couldn&rsquo;t save. Try again.</span> : null}
            </span>
          </div>
        </div>
      </form>

      <div className={`${block} flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6`}>
        <div className="flex flex-col gap-0.5">
          <span className="text-[14px]">Sign out</span>
          <span className="text-[13px] text-st-text-3">End your session on this device.</span>
        </div>
        <button type="button" onClick={signOut} className={btnSecondary}>
          <SignOut size={16} weight="fill" />
          Sign out
        </button>
      </div>
    </div>
  );
}

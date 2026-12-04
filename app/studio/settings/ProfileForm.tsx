"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignOut } from "@phosphor-icons/react";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60";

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
    <div className="flex flex-col gap-8">
      <form onSubmit={save} className="flex flex-col gap-6 rounded-3xl border border-st-line bg-st-surface p-6">
        <div className="flex items-center gap-4">
          <div className="grid size-14 flex-none place-items-center overflow-hidden rounded-full border border-st-line bg-st-elevated font-st-serif text-[24px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- provider avatar, any host */}
            {image ? <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" /> : (name || email).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px]">{name || email}</div>
            <div className="truncate font-mono text-[12px] text-st-text-3">{email}</div>
          </div>
        </div>
        <label className="flex flex-col gap-2">
          <span className="text-[13px] text-st-text-2">Name</span>
          <input
            value={value}
            maxLength={80}
            onChange={(e) => {
              setValue(e.target.value);
              setState("idle");
            }}
            className={`h-11 rounded-xl border border-st-line bg-st-bg px-4 text-[15px] text-st-text ${focus}`}
          />
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={state === "saving" || !value.trim() || value.trim() === name}
            className={`h-10 rounded-full bg-st-text px-5 text-[14px] font-semibold text-st-bg transition-opacity hover:opacity-90 disabled:opacity-40 ${focus}`}
          >
            {state === "saving" ? "Saving…" : "Save"}
          </button>
          <span role="status" className="text-[13px] text-st-text-3">
            {state === "saved" ? "Saved" : state === "error" ? <span className="text-st-danger">Couldn&rsquo;t save. Try again.</span> : null}
          </span>
        </div>
      </form>

      <button type="button" onClick={signOut} className={`flex h-10 w-fit items-center gap-2 rounded-full border border-st-line px-5 text-[14px] text-st-text-2 transition-colors hover:text-st-text ${focus}`}>
        <SignOut size={18} weight="light" />
        Sign out
      </button>
    </div>
  );
}

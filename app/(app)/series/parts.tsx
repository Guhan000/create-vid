"use client";

import { Plus, X } from "@phosphor-icons/react";
import { BIBLE_LIMITS, CADENCES, RELEASE_PLATFORMS, SERIES_TIME_ZONES, type Cadence, type ReleasePlan, type SeriesBible } from "@/lib/engine/series";
import { btnGhost, focusRing as focus } from "../_components/ui";
import { PlatformIcon, platformOf } from "../schedule/platforms";

export const field = `w-full rounded-xl border border-st-line bg-st-surface px-3 py-2.5 text-[14px] text-st-text transition-colors placeholder:text-st-text-3 hover:border-st-line-strong disabled:opacity-60 ${focus}`;
export const label = "text-[12.5px] font-medium text-st-text-2";
const chip = (on: boolean) =>
  `flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors duration-150 ${focus} ${on ? "border-st-gold/60 bg-st-active text-st-text" : "border-st-line bg-st-hover text-st-text-2 hover:border-st-line-strong hover:text-st-text"}`;

/** Chips that pick one value. */
export function ChipRow<T extends string | number>({ name, value, options, onChange, disabled }: { name: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={String(o.id)} type="button" role="radio" aria-checked={o.id === value} disabled={disabled} onClick={() => onChange(o.id)} className={chip(o.id === value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const CADENCE_LABEL: Record<Cadence, string> = { daily: "Every day", weekdays: "Weekdays", weekly: "Once a week", manual: "When I choose" };
const ZONE_LABEL: Record<string, string> = {
  "America/New_York": "Eastern",
  "America/Chicago": "Central",
  "America/Denver": "Mountain",
  "America/Phoenix": "Arizona",
  "America/Los_Angeles": "Pacific",
  "America/Anchorage": "Alaska",
  "Pacific/Honolulu": "Hawaii",
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "7:00 PM" from "19:00". */
export function clock(timeLocal: string): string {
  const [h, m] = timeLocal.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** The release plan (D15): cadence, day, time, time zone, platforms. Posting stays a button for now. */
export function ReleaseEditor({ value, onChange, disabled }: { value: ReleasePlan; onChange: (r: ReleasePlan) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className={label}>How often</span>
        <ChipRow name="How often" value={value.cadence} disabled={disabled} options={CADENCES.map((c) => ({ id: c, label: CADENCE_LABEL[c] }))} onChange={(cadence) => onChange({ ...value, cadence })} />
      </div>
      {value.cadence !== "manual" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {value.cadence === "weekly" ? (
            <label className="flex flex-col gap-1.5">
              <span className={label}>Day</span>
              <select disabled={disabled} value={value.weekday ?? ""} onChange={(e) => onChange({ ...value, ...(e.target.value === "" ? { weekday: undefined } : { weekday: Number(e.target.value) }) })} className={field}>
                <option value="">Tomorrow&apos;s weekday</option>
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="flex flex-col gap-1.5">
            <span className={label}>Time</span>
            <input type="time" disabled={disabled} value={value.timeLocal} onChange={(e) => e.target.value && onChange({ ...value, timeLocal: e.target.value })} className={field} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={label}>Time zone</span>
            <select disabled={disabled} value={value.timezone} onChange={(e) => onChange({ ...value, timezone: e.target.value })} className={field}>
              {SERIES_TIME_ZONES.map((z) => (
                <option key={z} value={z}>
                  {ZONE_LABEL[z] ?? z}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <span className={label}>Where it goes</span>
        <div className="flex flex-wrap gap-1.5">
          {RELEASE_PLATFORMS.map((p) => {
            const on = value.platforms.includes(p);
            return (
              <button key={p} type="button" aria-pressed={on} disabled={disabled} onClick={() => onChange({ ...value, platforms: on ? value.platforms.filter((x) => x !== p) : [...value.platforms, p] })} className={chip(on)}>
                <PlatformIcon platform={p} size={14} />
                {platformOf(p)?.label ?? p}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The bible (D14): characters, world, plot so far, open threads. */
export function BibleEditor({ value, onChange, disabled }: { value: SeriesBible; onChange: (b: SeriesBible) => void; disabled?: boolean }) {
  const setChar = (i: number, patch: Partial<SeriesBible["characters"][number]>) => onChange({ ...value, characters: value.characters.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
  const setThread = (i: number, text: string) => onChange({ ...value, openThreads: value.openThreads.map((t, k) => (k === i ? text : t)) });
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className={label}>Characters</span>
        <ul className="flex flex-col divide-y divide-st-line border-y border-st-line">
          {value.characters.map((c, i) => (
            <li key={i} className="grid gap-2 py-3 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
              <input aria-label="Name" disabled={disabled} value={c.name} maxLength={BIBLE_LIMITS.name} onChange={(e) => setChar(i, { name: e.target.value })} className={field} />
              <div className="flex flex-col gap-2">
                <textarea aria-label={`${c.name || "Character"}'s look`} disabled={disabled} rows={2} value={c.look} maxLength={BIBLE_LIMITS.look} placeholder="Look: face, hair, age, outfit" onChange={(e) => setChar(i, { look: e.target.value })} className={`${field} resize-none`} />
                <input aria-label={`${c.name || "Character"}'s role`} disabled={disabled} value={c.role} maxLength={BIBLE_LIMITS.role} placeholder="Role in the story" onChange={(e) => setChar(i, { role: e.target.value })} className={field} />
              </div>
              <button type="button" aria-label={`Remove ${c.name || "character"}`} disabled={disabled} onClick={() => onChange({ ...value, characters: value.characters.filter((_, k) => k !== i) })} className={`${btnGhost} size-10 self-start px-0`}>
                <X size={15} weight="bold" />
              </button>
            </li>
          ))}
        </ul>
        {value.characters.length < BIBLE_LIMITS.characters ? (
          <button type="button" disabled={disabled} onClick={() => onChange({ ...value, characters: [...value.characters, { name: "", look: "", role: "" }] })} className={`${btnGhost} h-9 w-fit px-3 text-[13px]`}>
            <Plus size={14} weight="bold" />
            Add a character
          </button>
        ) : null}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className={label}>World</span>
        <textarea disabled={disabled} rows={2} value={value.world.setting} maxLength={BIBLE_LIMITS.setting} placeholder="Where and when it happens, and its rules" onChange={(e) => onChange({ ...value, world: { ...value.world, setting: e.target.value } })} className={`${field} resize-none`} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>Tone</span>
        <input disabled={disabled} value={value.world.tone} maxLength={BIBLE_LIMITS.tone} placeholder="Funny, tense, warm…" onChange={(e) => onChange({ ...value, world: { ...value.world, tone: e.target.value } })} className={field} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>Plot so far</span>
        <textarea disabled={disabled} rows={4} value={value.plotSoFar} maxLength={BIBLE_LIMITS.plot} onChange={(e) => onChange({ ...value, plotSoFar: e.target.value })} className={`${field} resize-y`} />
      </label>
      <div className="flex flex-col gap-2">
        <span className={label}>Open threads</span>
        {value.openThreads.map((t, i) => (
          <div key={i} className="flex gap-2">
            <input aria-label={`Open thread ${i + 1}`} disabled={disabled} value={t} maxLength={BIBLE_LIMITS.thread} onChange={(e) => setThread(i, e.target.value)} className={field} />
            <button type="button" aria-label={`Remove open thread ${i + 1}`} disabled={disabled} onClick={() => onChange({ ...value, openThreads: value.openThreads.filter((_, k) => k !== i) })} className={`${btnGhost} size-10 flex-none px-0`}>
              <X size={15} weight="bold" />
            </button>
          </div>
        ))}
        {value.openThreads.length < BIBLE_LIMITS.threads ? (
          <button type="button" disabled={disabled} onClick={() => onChange({ ...value, openThreads: [...value.openThreads, ""] })} className={`${btnGhost} h-9 w-fit px-3 text-[13px]`}>
            <Plus size={14} weight="bold" />
            Add a thread
          </button>
        ) : null}
      </div>
    </div>
  );
}

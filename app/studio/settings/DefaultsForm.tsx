"use client";

import { useEffect, useState } from "react";
import { STUDIO_ASPECTS, STUDIO_LENGTHS, STUDIO_TIERS, tierUnlocked } from "@/lib/studio/catalog";
import { FALLBACK_DEFAULTS, readDefaults, writeDefaults, type StudioDefaults } from "@/lib/studio/defaults";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60";

function Group<T extends string>({ label, value, options, onChange, locked }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void; locked?: (id: T) => boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-3">
      <span className="text-[13px] text-st-text-2">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const off = locked?.(o.id) ?? false;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={value === o.id}
              disabled={off}
              onClick={() => onChange(o.id)}
              className={`h-9 rounded-full px-4 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${focus} ${
                value === o.id ? "bg-st-text text-st-bg" : "border border-st-line text-st-text-2 hover:border-st-line-strong hover:text-st-text"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DefaultsForm({ planId }: { planId: string | null }) {
  const [d, setD] = useState<StudioDefaults>(FALLBACK_DEFAULTS);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
  useEffect(() => setD(readDefaults()), []);
  const update = (patch: Partial<StudioDefaults>) =>
    setD((prev) => {
      const next = { ...prev, ...patch };
      writeDefaults(next);
      return next;
    });

  return (
    <div className="flex flex-col gap-8 rounded-3xl border border-st-line bg-st-surface p-6">
      <Group label="Aspect" value={d.aspect} options={STUDIO_ASPECTS} onChange={(aspect) => update({ aspect })} />
      <Group label="Length" value={d.length} options={STUDIO_LENGTHS} onChange={(length) => update({ length })} />
      <Group
        label="Model"
        value={d.tier}
        options={STUDIO_TIERS.map((t) => ({ id: t.id, label: `${t.label} · ${t.model}` }))}
        onChange={(tier) => update({ tier })}
        locked={(id) => !tierUnlocked(id, planId)}
      />
    </div>
  );
}

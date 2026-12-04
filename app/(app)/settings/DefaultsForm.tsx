"use client";

import { useEffect, useState } from "react";
import { STUDIO_ASPECTS, STUDIO_LENGTHS, STUDIO_TIERS, tierUnlocked } from "@/lib/studio/catalog";
import { FALLBACK_DEFAULTS, readDefaults, writeDefaults, type StudioDefaults } from "@/lib/studio/defaults";
import { Segmented } from "../_components/Segmented";
import { block } from "../_components/ui";

function Row({ label, line, children }: { label: string; line: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-st-line p-5 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
      <div className="flex flex-col gap-0.5">
        <span className="text-[14px]">{label}</span>
        <span className="text-[13px] text-st-text-3">{line}</span>
      </div>
      {children}
    </div>
  );
}

/** Starting values for the create panel. Saved in this browser. */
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
    <div className="flex flex-col gap-3">
      <div className={block}>
        <Row label="Aspect" line="Frame shape for new videos.">
          <Segmented id="def-aspect" label="Aspect" size="sm" value={d.aspect} onChange={(v) => update({ aspect: v as StudioDefaults["aspect"] })} items={STUDIO_ASPECTS.map((a) => ({ id: a.id, label: a.label }))} />
        </Row>
        <Row label="Length" line="How long new videos run.">
          <Segmented id="def-length" label="Length" size="sm" value={d.length} onChange={(v) => update({ length: v as StudioDefaults["length"] })} items={STUDIO_LENGTHS.map((l) => ({ id: l.id, label: l.label }))} />
        </Row>
        <Row label="Model" line="Higher tiers look better and cost more credits.">
          <Segmented
            id="def-tier"
            label="Model"
            size="sm"
            value={d.tier}
            onChange={(v) => update({ tier: v as StudioDefaults["tier"] })}
            items={STUDIO_TIERS.map((t) => ({ id: t.id, label: `${t.label} · ${t.model}`, disabled: !tierUnlocked(t.id, planId) }))}
          />
        </Row>
      </div>
      <p className="px-1 text-[13px] text-st-text-3">Saved in this browser.</p>
    </div>
  );
}

"use client";

import { Dialog } from "@/app/components/ui/Dialog";
import { ModeCard } from "@/app/dashboard/components/shared/ModeCard";
import type { CreateMode } from "@/app/dashboard/components/shared/create-modes";

/**
 * Every format with its sample clip, so the chip row can stay short as more
 * formats ship. Picking one navigates; the current one is marked.
 */
export function FormatsDialog({
  open,
  onOpenChange,
  modes,
  currentHref,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modes: CreateMode[];
  currentHref?: string;
}): React.ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="All formats" size="lg">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {modes.map((mode) => (
          <li key={mode.href} className="min-w-0">
            <ModeCard
              mode={mode}
              current={mode.href === currentHref}
              onNavigate={() => onOpenChange(false)}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

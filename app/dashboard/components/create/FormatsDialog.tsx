"use client";

import { Dialog } from "@/app/components/ui/Dialog";
import { ModeCard } from "@/app/dashboard/components/shared/ModeCard";
import type { CreateMode } from "@/app/dashboard/components/shared/create-modes";

/**
 * Every format with its sample clip, so the chip row can stay short as more
 * formats ship. Picking one navigates; the current one gets the gold ring and
 * check. Cards are 4:5 here (9:14 on Home) so two rows fit a laptop screen.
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
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="All formats"
      description="Pick a format to start a new video. Each one has its own settings."
      size="lg"
    >
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {modes.map((mode) => (
          <li key={mode.href} className="min-w-0">
            <ModeCard
              mode={mode}
              current={mode.href === currentHref}
              onNavigate={() => onOpenChange(false)}
              className="aspect-[4/5] p-3 sm:p-4"
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

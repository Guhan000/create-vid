"use client";

import { useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Trash } from "@phosphor-icons/react";
import { deleteLibraryVideo } from "../actions";
import { btnGhost, btnIcon } from "../../_components/ui";
import { cn } from "@/lib/utils";

export function DeleteVideoButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Delete"
          className={cn(btnIcon, `hover:text-st-danger`)}
        >
          <Trash size={17} weight="fill" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content className="st-pop studio-root fixed left-1/2 top-1/2 z-50 w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-st-line bg-st-elevated p-6 shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
          <span className="mb-4 grid size-10 place-items-center rounded-full bg-st-danger/12 text-st-danger">
            <Trash size={18} weight="fill" />
          </span>
          <Dialog.Title className="text-[18px] font-semibold">Delete this video?</Dialog.Title>
          <Dialog.Description className="mt-1.5 text-[14px] leading-relaxed text-st-text-2">It&rsquo;s removed from your library, along with any scheduled posts. This can&rsquo;t be undone.</Dialog.Description>
          {error ? <p role="alert" className="mt-3 text-[13px] text-st-danger">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <button type="button" disabled={pending} className={btnGhost}>
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setError(null);
                  try {
                    await deleteLibraryVideo(id);
                  } catch (e) {
                    // redirect() throws on success; anything else is a real failure.
                    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
                    setError("Couldn't delete. Try again.");
                  }
                })
              }
              className="h-10 rounded-xl bg-st-danger px-5 text-[14px] font-semibold text-st-ink transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-text/70 disabled:opacity-50"
            >
              {pending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

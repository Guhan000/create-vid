"use client";

import { useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Trash } from "@phosphor-icons/react";
import { deleteLibraryVideo } from "../actions";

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
          className="grid size-10 place-items-center rounded-full border border-st-line text-st-text-2 transition-colors hover:border-st-danger/50 hover:text-st-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60"
        >
          <Trash size={18} weight="light" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="studio-root fixed left-1/2 top-1/2 z-50 w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-st-line bg-st-elevated p-6 shadow-2xl">
          <Dialog.Title className="font-st-serif text-[26px] leading-tight">Delete this video?</Dialog.Title>
          <Dialog.Description className="mt-2 text-[14px] text-st-text-2">Its scheduled posts are removed too.</Dialog.Description>
          {error ? <p role="alert" className="mt-3 text-[13px] text-st-danger">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <button type="button" disabled={pending} className="h-10 rounded-full px-4 text-[14px] text-st-text-2 hover:text-st-text disabled:opacity-40">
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
              className="h-10 rounded-full bg-st-danger px-5 text-[14px] font-semibold text-st-bg transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

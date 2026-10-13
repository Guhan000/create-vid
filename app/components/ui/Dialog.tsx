"use client";

import { cn } from "@/lib/utils";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { IconButton } from "./Button";

const widths = { sm: "sm:max-w-[440px]", md: "sm:max-w-[560px]", lg: "sm:max-w-[720px]" } as const;

/**
 * Confirmations and focused pickers only — reach for inline UI first.
 * Desktop: centered, radius xl. Mobile: bottom sheet. Radix handles focus
 * trap, Escape, scroll lock, and returning focus to the trigger.
 *
 *   <Dialog open={open} onOpenChange={setOpen} title="Delete this project?"
 *     description="…" footer={<><Button variant="ghost">Cancel</Button><Button variant="danger">Delete project</Button></>} />
 */
export function Dialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  size = "sm",
  footer,
  children,
  className,
  stacked = false,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional element that opens the dialog (rendered asChild). */
  trigger?: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  size?: keyof typeof widths;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** Opened on top of another dialog: lift the backdrop so it dims the dialog beneath. */
  stacked?: boolean;
}): React.ReactElement {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger> : null}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={cn("cv-animate-overlay-in fixed inset-0 bg-cv-backdrop backdrop-blur-[4px]", stacked ? "z-modal" : "z-overlay")} />
        <RadixDialog.Content
          className={cn(
            "cv-animate-dialog-in fixed z-modal flex max-h-[88dvh] w-full flex-col overflow-hidden border border-cv-border-strong bg-cv-bg-elevated shadow-modal focus:outline-none",
            "inset-x-0 bottom-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-0",
            widths[size],
            className,
          )}
        >
          <div className="flex items-start gap-4 px-5 pt-5">
            <div className="min-w-0 flex-1">
              <RadixDialog.Title className="font-sans text-title font-semibold tracking-normal text-cv-text-primary">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="mt-1.5 text-body text-cv-text-secondary">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close asChild>
              <IconButton aria-label="Close" size="sm" className="-mr-1.5 -mt-1">
                <X />
              </IconButton>
            </RadixDialog.Close>
          </div>
          {children ? (
            <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-5 pt-4">
              {children}
            </div>
          ) : null}
          {footer ? (
            <div className="flex flex-col-reverse gap-2 p-5 sm:flex-row sm:justify-end">{footer}</div>
          ) : (
            <div className="h-5" />
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Wrap a footer button so it closes the dialog on click. */
export const DialogClose = RadixDialog.Close;

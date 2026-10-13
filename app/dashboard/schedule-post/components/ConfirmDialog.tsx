"use client";

import { Button } from "@/app/components/ui/Button";
import { Dialog } from "@/app/components/ui/Dialog";

/**
 * Destructive-action confirmation. While `loading`, the dialog cannot be dismissed and the
 * confirm button shows a spinner; the parent closes it once the action settles.
 */
export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = "Keep it", loading, onConfirm, onClose, children }: {
  open: boolean;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}): React.ReactElement {
  return <Dialog open={open} onOpenChange={(next) => { if (!next && !loading) onClose(); }} size="sm" stacked
    title={title} description={description}
    footer={<>
      <Button variant="ghost" disabled={loading} onClick={onClose}>{cancelLabel}</Button>
      <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
    </>}>
    {children}
  </Dialog>;
}

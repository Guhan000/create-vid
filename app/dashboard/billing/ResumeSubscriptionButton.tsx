"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { useToast } from "@/app/components/ui/Toast";
import { captureEvent } from "@/lib/analytics/track";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResumeSubscriptionButton({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const toast = useToast();

  async function resumeSubscription() {
    if (pending || disabled) return;
    setPending(true);
    try {
      const response = await fetch("/api/billing/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not resume your subscription.");
      captureEvent("subscription_resumed");
      toast({ tone: "success", message: "Subscription resumed. Your plan keeps renewing as usual." });
      router.refresh();
    } catch (cause) {
      toast({ tone: "danger", message: cause instanceof Error ? cause.message : "Could not resume your subscription." });
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      disabled={pending || disabled}
      aria-busy={pending}
      onClick={() => void resumeSubscription()}
      className={buttonClasses({ variant: "secondary", size: "sm", className: "w-full sm:w-auto" })}
    >
      {pending ? "Resuming…" : "Resume subscription"}
    </button>
  );
}

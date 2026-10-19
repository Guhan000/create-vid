"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { useRouter } from "next/navigation";
import { captureEvent } from "@/lib/analytics/posthog-client";
import { useState } from "react";

export function ResumeSubscriptionButton({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resumeSubscription() {
    if (pending || disabled) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not resume your subscription.");
      captureEvent("subscription_resumed");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resume your subscription.");
      setPending(false);
    }
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        disabled={pending || disabled}
        aria-busy={pending}
        onClick={() => void resumeSubscription()}
        className={buttonClasses({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })}
      >
        {pending ? "Resuming…" : "Resume subscription"}
      </button>
      {error ? <p role="alert" className="mt-2 max-w-[36ch] text-caption text-cv-danger">{error}</p> : null}
    </div>
  );
}

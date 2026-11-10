import { withPostHog } from "@/lib/analytics/posthog-client";

// Browser product events, sent to PostHog. Safe to call before PostHog has
// loaded or when it's blocked: the call waits or is dropped.

type EventProperties = Record<string, string | number | boolean>;

export function captureEvent(event: string, properties?: EventProperties): void {
  withPostHog((posthog) => {
    posthog.capture(event, properties);
  });
}

/** Marketing goal (tool use, CTA clicks). Same as captureEvent; kept for its call sites. */
export function trackGoal(goal: string, params?: Record<string, string>): void {
  if (typeof window === "undefined") return;
  captureEvent(goal, params);
}

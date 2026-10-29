import { withPostHog } from "@/lib/analytics/posthog-client";

// DataFast custom goals (script loaded in app/layout.tsx). Safe to call before
// the script has loaded or when it's blocked: the call is simply dropped.

type DataFast = (goal: string, params?: Record<string, string>) => void;
type EventProperties = Record<string, string | number | boolean>;

export function captureEvent(event: string, properties?: EventProperties): void {
  withPostHog((posthog) => {
    posthog.capture(event, properties);
  });
}

export function trackGoal(goal: string, params?: Record<string, string>): void {
  if (typeof window === "undefined") return;
  const df = (window as unknown as { datafast?: DataFast }).datafast;
  try {
    df?.(goal, params);
  } catch {
    // Analytics must never break the page.
  }
  captureEvent(goal, params);
}

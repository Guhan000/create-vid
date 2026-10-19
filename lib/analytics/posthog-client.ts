"use client";

import posthog from "posthog-js";

// PostHog product analytics (initialised in instrumentation-client.ts). Like
// trackGoal, every call is safe when PostHog is not configured, blocked or
// failing: the event is dropped and the user flow continues.

type Properties = Record<string, unknown>;

function ready(): boolean {
  return typeof window !== "undefined" && Boolean(posthog.__loaded);
}

export function captureEvent(event: string, properties?: Properties): void {
  if (!ready()) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break the page.
  }
}

export function identifyUser(distinctId: string, properties?: Properties): void {
  if (!ready()) return;
  try {
    posthog.identify(distinctId, properties);
  } catch {
    // Analytics must never break the page.
  }
}

export function resetAnalyticsUser(): void {
  if (!ready()) return;
  try {
    posthog.reset();
  } catch {
    // Analytics must never break the page.
  }
}

export function captureClientException(error: unknown): void {
  if (!ready()) return;
  try {
    posthog.captureException(error);
  } catch {
    // Analytics must never break the page.
  }
}

import type { PostHog } from "posthog-js";
import { POSTHOG_PROXY_PATH } from "@/workers/posthog-proxy";

// posthog-js is downloaded only after the page has loaded and gone idle, so it
// stays off the critical path (first paint, hydration, the first tap). Calls
// made before then wait for it and run in order. Without PostHog
// configuration, or if the script fails to load, every call is a no-op.

const projectKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

let resolveReady: (posthog: PostHog | null) => void = () => {};
const ready = new Promise<PostHog | null>((resolve) => {
  resolveReady = resolve;
});
let started = false;

function isConfigured(): boolean {
  return Boolean(projectKey && apiHost) && typeof window !== "undefined";
}

async function load(): Promise<void> {
  try {
    const { default: posthog } = await import("posthog-js");
    posthog.init(projectKey as string, {
      // Production builds send through our own domain (workers/posthog-proxy.ts)
      // so ad blockers don't drop events; `next dev` has no proxy.
      api_host: process.env.NODE_ENV === "production" ? POSTHOG_PROXY_PATH : apiHost,
      ui_host: apiHost?.replace(".i.posthog.com", ".posthog.com"),
      defaults: "2025-05-24",
      capture_exceptions: true,
      // Replays never show what people type (prompts, emails, payment fields).
      session_recording: { maskAllInputs: true },
      // Not used yet; skips loading the surveys script.
      disable_surveys: true,
      debug: process.env.NODE_ENV === "development",
    });
    resolveReady(posthog);
  } catch {
    resolveReady(null);
  }
}

/** Called once from instrumentation-client.ts. */
export function startPostHog(): void {
  if (started) return;
  started = true;
  if (!isConfigured()) {
    resolveReady(null);
    return;
  }
  const whenIdle = (): void => {
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => void load(), { timeout: 4000 });
    } else {
      setTimeout(() => void load(), 1500);
    }
  };
  if (document.readyState === "complete") {
    whenIdle();
  } else {
    window.addEventListener("load", whenIdle, { once: true });
  }
}

/** Runs `use` once PostHog is ready. Never throws. */
export function withPostHog(use: (posthog: PostHog) => void): void {
  if (!isConfigured()) return;
  void ready
    .then((posthog) => {
      if (posthog) use(posthog);
    })
    .catch(() => {
      // Analytics must never break the page.
    });
}

import posthog from "posthog-js";

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (!posthogKey || !posthogHost) {
  // Analytics are optional: without keys the app runs normally and
  // posthog-js calls elsewhere are no-ops.
  if (process.env.NODE_ENV === "development") {
    console.warn("[posthog] NEXT_PUBLIC_POSTHOG_KEY/HOST missing; analytics disabled.");
  }
} else {
  try {
    posthog.init(posthogKey, {
      api_host: posthogHost,
      defaults: "2026-01-30",
      capture_exceptions: true,
      tracing_headers: [window.location.hostname],
      debug: process.env.NODE_ENV === "development",
    });
  } catch (error) {
    console.warn("[posthog] Could not start analytics; continuing without it.", error);
  }
}

import { after } from "next/server";
import { PostHog } from "posthog-node";
import { cloudflareRequestContext, keepAlive } from "@/lib/analytics/keep-alive";

// Speed baseline (perf plan, Phase 0): how long each server step of a page,
// layout, server action or API route takes — auth, database, billing
// provider — sent to PostHog as one `server_timing` event after the response
// has finished. Timing only wraps existing calls: results and errors pass
// through unchanged, and sending never delays or fails the request. Without
// PostHog configuration nothing is sent.

const isolateStartedAt = Date.now();
let timersStarted = 0;

export type ServerTimer = {
  /** Runs `run` and records how long it took; its result or error passes through. */
  step<T>(name: string, run: () => PromiseLike<T>): Promise<T>;
  /** Ties the event to the signed-in user, when known. */
  setUser(userId: string | null | undefined): void;
};

export function startServerTimer(route: string): ServerTimer {
  const startedAt = Date.now();
  // First timer in this Worker isolate: the request paid the cold start.
  const coldStart = timersStarted === 0;
  timersStarted += 1;
  const steps: Record<string, number> = {};
  let lastStepEndedAt = startedAt;
  let failedStep: string | null = null;
  let userId: string | null = null;

  try {
    after(() => {
      send(userId, {
        route,
        total_ms: lastStepEndedAt - startedAt,
        ...steps,
        failed_step: failedStep,
        cold_start: coldStart,
        isolate_age_s: Math.round((startedAt - isolateStartedAt) / 1000),
      });
    });
  } catch {
    // Outside a request (tests, scripts): nothing to report.
  }

  return {
    async step<T>(name: string, run: () => PromiseLike<T>): Promise<T> {
      const stepStartedAt = Date.now();
      try {
        return await run();
      } catch (error) {
        failedStep ??= name;
        throw error;
      } finally {
        lastStepEndedAt = Date.now();
        steps[`${name}_ms`] = lastStepEndedAt - stepStartedAt;
      }
    },
    setUser(id) {
      userId = id ?? null;
    },
  };
}

function send(userId: string | null, properties: Record<string, string | number | boolean | null>): void {
  const token = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!token || !host) return;
  try {
    const cf = cloudflareRequestContext()?.cf;
    const posthog = new PostHog(token, { host, flushAt: 1, flushInterval: 0, waitUntil: keepAlive });
    posthog.capture({
      distinctId: userId ?? "server",
      event: "server_timing",
      properties: {
        ...properties,
        // Which Cloudflare data center ran the request (distance to the database).
        cf_colo: typeof cf?.colo === "string" ? cf.colo : null,
        cf_country: typeof cf?.country === "string" ? cf.country : null,
        environment: process.env.NODE_ENV ?? "unknown",
        ...(userId ? {} : { $process_person_profile: false }),
      },
    });
  } catch {
    // Telemetry must never break the request.
  }
}

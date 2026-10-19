import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";

let provider: LoggerProvider | null | undefined;

/**
 * PostHog log export, created on first use rather than at module load (so no
 * timers or exporters start in a Worker's global scope). Missing keys disable
 * it quietly; analytics must never stop the app from starting.
 */
export function getPostHogLogProvider(): LoggerProvider | null {
  if (provider !== undefined) return provider;
  const projectToken = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  if (!projectToken || !host) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[posthog] NEXT_PUBLIC_POSTHOG_KEY/HOST missing; PostHog logs disabled.");
    }
    provider = null;
    return provider;
  }
  try {
    provider = new LoggerProvider({
      resource: resourceFromAttributes({ "service.name": "creat-vid" }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host.replace(/\/$/, "")}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${projectToken}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ],
    });
  } catch (error) {
    console.warn("[posthog] Could not start PostHog logs; continuing without them.", {
      message: error instanceof Error ? error.message : String(error),
    });
    provider = null;
  }
  return provider;
}

export function register(): void {
  // The provider is deliberately not global: only log records emitted through
  // lib/analytics/posthog-logs.ts leave this application for PostHog.
}

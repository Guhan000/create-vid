import { SeverityNumber, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

// Server-side lifecycle logs sent to PostHog Logs. Created on first use in a
// request, so routes that never log (and the middleware) don't pay for the
// exporter. Logging never throws: without PostHog configuration it does nothing.

let provider: LoggerProvider | null | undefined;
let logger: Logger | undefined;

function postHogLogger(): Logger | undefined {
  if (provider !== undefined) return logger;
  const token = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  provider = null;
  if (!token || !host) return undefined;
  try {
    provider = new LoggerProvider({
      resource: resourceFromAttributes({ "service.name": "creat-vid" }),
      processors: [
        new BatchLogRecordProcessor(
          new OTLPLogExporter({
            url: new URL("/i/v1/logs", host).toString(),
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        ),
      ],
    });
    logger = provider.getLogger("creat-vid.posthog-exporter");
  } catch {
    provider = null;
  }
  return logger;
}

export function logPostHogLifecycle(
  body: string,
  severityNumber: SeverityNumber,
  attributes: Record<string, string | number | boolean>,
): void {
  try {
    postHogLogger()?.emit({ body, severityNumber, attributes });
  } catch {
    // Telemetry must never break the request.
  }
}

/** Sends the request's logs and drops the provider, so no export timer or
 * pending send outlives the request (Workers can't share I/O across requests). */
export async function flushPostHogLifecycleLogs(): Promise<void> {
  const current = provider;
  provider = undefined;
  logger = undefined;
  try {
    await current?.shutdown();
  } catch {
    // Telemetry must never break the request.
  }
}

export { SeverityNumber };

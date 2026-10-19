import { SeverityNumber } from "@opentelemetry/api-logs";
import { getPostHogLogProvider } from "@/instrumentation";

type ScriptGeneratorLog = {
  event: "script_generator_started" | "script_generator_completed" | "script_generator_failed";
  format: string;
  length_seconds: number;
  duration_ms?: number;
  status_code?: number;
};

// Never let log export hold up or fail a response.
const FLUSH_TIMEOUT_MS = 2_000;

export function emitScriptGeneratorLog(record: ScriptGeneratorLog): void {
  try {
    getPostHogLogProvider()?.getLogger("posthog-script-generator").emit({
      body: record.event,
      severityNumber: record.event === "script_generator_failed" ? SeverityNumber.ERROR : SeverityNumber.INFO,
      attributes: record,
    });
  } catch {
    // Analytics only; the request outcome is unaffected.
  }
}

export async function flushPostHogLogs(): Promise<void> {
  const provider = getPostHogLogProvider();
  if (!provider) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      provider.forceFlush(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // Analytics only; a failed export is dropped.
  } finally {
    clearTimeout(timer);
  }
}

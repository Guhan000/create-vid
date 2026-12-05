/**
 * $0 provider for tests and local dev (PROVIDER_MODE=mock). Stateless, so it
 * works across Workflow steps and isolates: the job id carries its submit
 * time and outcome. Prompt markers pick an outcome:
 *   [mock:refuse]  the job is refused (moderation)
 *   [mock:fail]    the job fails (transient)
 *   [mock:busy]    the submit is turned away (busy)
 *   [mock:lost]    the submit is ambiguous
 * Output URLs point at `fixtureBaseUrl` (clip.mp4 / image.png).
 */
import type { ProviderAdapter, StatusResult, SubmitResult } from "../types";

export function mockAdapter(config: { fixtureBaseUrl: string; runMs?: number; now?: () => number }): ProviderAdapter {
  const now = config.now ?? (() => Date.now());
  const runMs = config.runMs ?? 0;
  const base = config.fixtureBaseUrl.replace(/\/$/, "");
  return {
    id: "mock",
    idempotent: true,
    canCancel: true,
    outputTtlMs: 24 * 3600_000,
    refusalFallback: false,
    allowsSensitive: true,

    async submit(_route, request, { idempotencyKey }): Promise<SubmitResult> {
      if (request.prompt.includes("[mock:busy]")) return { kind: "not_accepted", reason: "busy", message: "mock busy" };
      if (request.prompt.includes("[mock:lost]")) return { kind: "ambiguous", message: "mock lost submit" };
      const outcome = request.prompt.includes("[mock:refuse]") ? "refuse" : request.prompt.includes("[mock:fail]") ? "fail" : "ok";
      return { kind: "accepted", externalId: `mock.${now()}.${outcome}.${request.kind}.${idempotencyKey}` };
    },

    async status(_route, _request, externalId): Promise<StatusResult> {
      const [, at, outcome, kind] = externalId.split(".");
      if (now() - Number(at) < runMs) return { kind: "running" };
      if (outcome === "refuse") return { kind: "failed", reason: "refused", message: "mock: rejected by content moderation" };
      if (outcome === "fail") return { kind: "failed", reason: "transient", message: "mock: generation failed" };
      return { kind: "succeeded", url: `${base}/${kind === "image" ? "image.png" : "clip.mp4"}` };
    },

    async cancel(): Promise<boolean> {
      return true;
    },
  };
}

// Maintenance switch for the database cutover (docs/cf-migration/cutover-runbook.md).
//
// MAINTENANCE_MODE=1 (a runtime setting: a Worker secret, no rebuild) pauses everything that writes
// user data, so nothing changes in the old database after the export:
//   - signed-in pages (/dashboard, /auth): a "back in a few minutes" page, status 503
//   - every API route and every non-GET request (server actions, checkout, Dodo webhooks, social
//     OAuth callbacks, sign-in): 503 + Retry-After. Dodo retries webhooks that fail, so payments
//     made during the window are delivered afterwards.
//   - public pages (landing, SEO, pricing) stay up.
// Left running on purpose, so work already started can finish before the export: /api/inngest and
// the video executor/workflow Workers. The export refuses to run until nothing is in flight.
//
// The owner can still use the site during the window to test: open /?maintenance_bypass=<token>
// once (MAINTENANCE_BYPASS_TOKEN, at least 24 characters) to get a bypass cookie.
//
// No framework imports: used by the Next.js middleware and by the Workers.

/** A Worker's maintenance setting (secret MAINTENANCE_MODE; delete the secret to resume). */
export interface MaintenanceBindings {
  MAINTENANCE_MODE?: string;
}

export const MAINTENANCE_BYPASS_COOKIE = "cv_maintenance_bypass";
export const MAINTENANCE_BYPASS_PARAM = "maintenance_bypass";
export const MAINTENANCE_RETRY_AFTER_SECONDS = 600;
const MIN_BYPASS_TOKEN_LENGTH = 24;

export function maintenanceOn(value: string | undefined | null): boolean {
  return /^(1|true|on|yes)$/i.test((value ?? "").trim());
}

/** Constant-time comparison, so the token can't be guessed from response timing. */
function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function validBypassToken(token: string | undefined | null): token is string {
  return typeof token === "string" && token.trim().length >= MIN_BYPASS_TOKEN_LENGTH;
}

export function hasBypass(given: string | undefined | null, token: string | undefined | null): boolean {
  return validBypassToken(token) && typeof given === "string" && sameToken(given, token.trim());
}

export type MaintenanceDecision =
  | { kind: "pass" }
  | { kind: "set-bypass" }
  | { kind: "page" }
  | { kind: "api" };

export interface MaintenanceRequest {
  method: string;
  path: string;
  bypassCookie?: string | null;
  bypassParam?: string | null;
}

export function maintenanceDecision(
  request: MaintenanceRequest,
  settings: { mode: string | undefined | null; bypassToken: string | undefined | null },
): MaintenanceDecision {
  if (!maintenanceOn(settings.mode)) return { kind: "pass" };
  if (hasBypass(request.bypassParam, settings.bypassToken)) return { kind: "set-bypass" };
  if (hasBypass(request.bypassCookie, settings.bypassToken)) return { kind: "pass" };

  const path = request.path;
  // In-flight video work (Inngest) keeps running until the export's idle check passes.
  if (path === "/api/inngest" || path.startsWith("/api/inngest/")) return { kind: "pass" };
  if (path.startsWith("/api/")) return { kind: "api" };
  if (request.method !== "GET" && request.method !== "HEAD") return { kind: "api" };
  if (path === "/dashboard" || path.startsWith("/dashboard/") || path === "/auth" || path.startsWith("/auth/")) {
    return { kind: "page" };
  }
  return { kind: "pass" };
}

export const MAINTENANCE_MESSAGE = "CreatVid is being upgraded. Back in a few minutes; nothing you made is affected.";

export function maintenanceHtml(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Back in a few minutes · CreatVid</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06060A;color:#F0F1F3;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:420px;padding:32px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{color:#B7BBC2;margin:0}span{color:#E5B83A}</style></head>
<body><main><h1>Back in <span>a few minutes</span></h1><p>${MAINTENANCE_MESSAGE}</p></main></body></html>`;
}

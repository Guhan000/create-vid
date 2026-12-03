import { isStudioAuth } from "@/lib/auth/backend";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ToolRateLimitBucket, ToolRateLimitResult } from "@/lib/types/database";

// Rate limits for the public free tools that call an LLM (no sign-in, so the
// visitor is identified by a salted hash of their IP). Counters live in
// Supabase (public.consume_tool_rate_limits), or in D1 under
// NEXT_PUBLIC_AUTH_BACKEND=studio, so they hold across every Worker isolate,
// not just the one that served the request.

export type ToolLimits = {
  /** Short burst window per visitor. */
  burst: { limit: number; windowSeconds: number };
  /** Per visitor per UTC day. */
  daily: number;
  /** All visitors together per UTC day: the hard cap on LLM spend. */
  globalDaily: number;
};

const DAY = 86_400;

/** Visitor IP as seen by Cloudflare, falling back to the usual proxy headers. */
export function clientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

async function hashVisitor(ip: string): Promise<string> {
  // Any server-only secret works as the salt; it only has to stay private.
  const salt = process.env.TOOLS_RATE_LIMIT_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Counts one request against every bucket, or none of them if any is full.
 * Throws when the limiter can't be reached; callers should fail closed, since
 * an unlimited public LLM endpoint is the worse outcome.
 */
export async function consumeToolRateLimit(tool: string, ip: string, limits: ToolLimits): Promise<ToolRateLimitResult> {
  const visitor = await hashVisitor(ip);
  // Same order on every call: the database locks rows in this order.
  const buckets: ToolRateLimitBucket[] = [
    { key: `${tool}:burst:${visitor}`, limit: limits.burst.limit, window_seconds: limits.burst.windowSeconds },
    { key: `${tool}:day:${visitor}`, limit: limits.daily, window_seconds: DAY },
    { key: `${tool}:global`, limit: limits.globalDaily, window_seconds: DAY },
  ];
  return consumeRateLimitBuckets(buckets);
}

/**
 * Counts one request against every bucket, or none if any is full. Throws when
 * the limiter can't be reached (callers fail closed).
 */
export async function consumeRateLimitBuckets(buckets: ToolRateLimitBucket[]): Promise<ToolRateLimitResult> {
  if (isStudioAuth) {
    const [{ getStudioD1 }, { consumeRateLimitsD1 }] = await Promise.all([import("@/lib/db/runtime"), import("./rate-limit-d1")]);
    try { return await consumeRateLimitsD1(await getStudioD1(), buckets); }
    catch (cause) { throw new Error(`Rate limiter unavailable: ${cause instanceof Error ? cause.message : "D1 error"}`); }
  }
  const { data, error } = await createAdminClient().rpc("consume_tool_rate_limits", { p_buckets: buckets });
  if (error || !data) {
    throw new Error(`Rate limiter unavailable: ${error?.message ?? "empty response"}`);
  }
  return data;
}

import type { ToolRateLimitBucket, ToolRateLimitResult } from "@/lib/types/database";

/**
 * D1 port of consume_tool_rate_limits: fixed windows, and a request counts
 * against every bucket or none of them. One D1 batch is one atomic,
 * serialized transaction, so the check and the increment can't interleave
 * with another request (the Postgres version needed row locks for this).
 *
 * Why D1 rather than the Workers Rate Limiting binding: that binding only has
 * 10 s / 60 s periods and counts per Cloudflare location. These limits need
 * daily windows and one global daily cap on LLM spend.
 */
export async function consumeRateLimitsD1(d1: D1Database, buckets: ToolRateLimitBucket[], now = new Date()): Promise<ToolRateLimitResult> {
  if (!Array.isArray(buckets) || buckets.length === 0) throw new Error("p_buckets must be a non-empty array");
  const nowS = now.getTime() / 1000;
  const rows = buckets.map((b) => {
    if (!b?.key || !Number.isInteger(b.limit) || !Number.isInteger(b.window_seconds) || b.limit < 1 || b.window_seconds < 1) {
      throw new Error(`invalid bucket ${JSON.stringify(b)}`);
    }
    return { ...b, start: Math.floor(nowS / b.window_seconds) * b.window_seconds };
  });
  const match = rows.map(() => "(bucket = ? AND window_start = ?)").join(" OR ");
  const keys = rows.flatMap((r) => [r.key, r.start]);
  const full = rows.map(() => "(bucket = ? AND window_start = ? AND hits >= ?)").join(" OR ");
  const fullArgs = rows.flatMap((r) => [r.key, r.start, r.limit]);

  const statements = [
    ...rows.map((r) => d1.prepare("INSERT INTO tool_rate_limits (bucket, window_start, hits) VALUES (?, ?, 0) ON CONFLICT DO NOTHING").bind(r.key, r.start)),
    // Count only when no bucket is already full.
    d1.prepare(`UPDATE tool_rate_limits SET hits = hits + 1 WHERE (${match}) AND NOT EXISTS (SELECT 1 FROM tool_rate_limits WHERE ${full})`).bind(...keys, ...fullArgs),
    d1.prepare(`SELECT bucket, window_start, hits FROM tool_rate_limits WHERE ${match}`).bind(...keys),
  ];
  // Old windows are useless; sweep them now and then instead of on a cron.
  if (Math.random() < 0.02) statements.push(d1.prepare("DELETE FROM tool_rate_limits WHERE window_start < ?").bind(Math.floor(nowS) - 2 * 86_400));
  const results = await d1.batch(statements);
  const allowed = (results[rows.length].meta.changes ?? 0) > 0;
  const after = results[rows.length + 1].results as { bucket: string; window_start: number; hits: number }[];
  const hits = (r: (typeof rows)[number]) => after.find((a) => a.bucket === r.key && a.window_start === r.start)?.hits ?? 0;

  let retry = 0;
  if (!allowed) {
    for (const r of rows) if (hits(r) >= r.limit) retry = Math.max(retry, Math.ceil(r.start + r.window_seconds - nowS));
  }
  const remaining = Math.min(...rows.map((r) => r.limit - hits(r)));
  return { allowed, retry_after_seconds: retry, remaining: Math.max(remaining, 0) };
}

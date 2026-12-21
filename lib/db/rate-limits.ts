import type { DbClient, DbRpc, RpcArgs } from "./client";

/** Counts one request against every bucket, or none if any is full (tool_rate_limits). */
export async function consumeToolRateLimits(db: DbClient, args: RpcArgs<"consume_tool_rate_limits">): Promise<DbRpc<"consume_tool_rate_limits">> {
  return db.rpc("consume_tool_rate_limits", args);
}

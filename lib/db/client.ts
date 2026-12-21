import type {
  PostgrestMaybeSingleResponse,
  PostgrestResponse,
  PostgrestSingleResponse,
  SupabaseClient,
} from "@supabase/supabase-js";
import type { Database } from "../types/database";

/**
 * The database handle every `lib/db` function takes.
 *
 * Today it is a Supabase client: the user-scoped one from `lib/supabase/server`
 * or the service-role one from `lib/supabase/admin`, exactly as the caller
 * already had it. The Cloudflare migration (docs/cf-migration/plan.md) swaps
 * what sits behind these functions; callers keep calling the same functions.
 *
 * Rules:
 * - No `.from()` or `.rpc()` outside `lib/db`. Add a function here instead.
 * - Every function states its return type with the aliases below. Inferred
 *   Supabase builder types are huge, and emitting them for incremental builds
 *   runs `next build` out of memory. The stated types are also the contract a
 *   second backend has to meet.
 */
export type DbClient = SupabaseClient<Database>;

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];
export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T]["Row"];
export type Insert<T extends TableName> = Tables[T]["Insert"];
export type Update<T extends TableName> = Tables[T]["Update"];
export type RpcName = keyof Functions;
export type RpcArgs<N extends RpcName> = Functions[N]["Args"];

/** `.single()`: the row, or an error when there is none. */
export type DbOne<T> = PostgrestSingleResponse<T>;
/** `.maybeSingle()`: the row or null. */
export type DbMaybe<T> = PostgrestMaybeSingleResponse<T>;
/** A list of rows. */
export type DbMany<T> = PostgrestResponse<T>;
/** A write without `.select()`. */
export type DbWrite = PostgrestSingleResponse<null>;
/** A head-only count: read `count`; `data` carries no rows. */
export type DbCount = PostgrestResponse<unknown>;
/** A database function's result. */
export type DbRpc<N extends RpcName> = PostgrestSingleResponse<Functions[N]["Returns"]>;

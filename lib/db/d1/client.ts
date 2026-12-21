// A supabase-js client whose database is D1: lib/db functions take it like any other DbClient.
// Requests never reach the network; createD1RestFetch answers them from D1 (lib/db/d1/rest.ts).
import { createClient } from "@supabase/supabase-js";
import type { DbClient } from "../client";
import type { D1DatabaseLike } from "./runtime";
import { createD1RestFetch, type D1RestOptions } from "./rest";

/** Never contacted: every request is answered by the D1 fetch. */
const LOCAL_URL = "https://d1.invalid";

/**
 * `userId` is the signed-in user the client acts for (the D1 stand-in for a user-scoped Supabase
 * client and its row-level security); null is the service client.
 * Only `.from()` and `.rpc()` work: auth, storage and realtime are not part of this client.
 */
export function createD1Client(db: D1DatabaseLike, options: D1RestOptions): DbClient {
  return createClient(LOCAL_URL, "d1", {
    global: { fetch: createD1RestFetch(db, options) },
    // A fixed token: supabase-js then builds no auth client and never reads or refreshes a session.
    accessToken: async () => "d1",
  }) as unknown as DbClient;
}

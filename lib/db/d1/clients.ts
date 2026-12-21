// The D1 clients the app hands to lib/db, when DB_BACKEND=d1.
import type { DbClient } from "../client";
import { getD1Binding } from "./binding";
import { createD1Client } from "./client";
import type { D1DatabaseLike } from "./runtime";

const serviceClients = new WeakMap<D1DatabaseLike, DbClient>();

/** The service client (Supabase's service_role): sees every row. Server-only paths. */
export function d1ServiceClient(db: D1DatabaseLike = getD1Binding()): DbClient {
  let client = serviceClients.get(db);
  if (!client) {
    client = createD1Client(db, { userId: null });
    serviceClients.set(db, client);
  }
  return client;
}

/**
 * A signed-in user's client (row-level security as in Postgres), or for null a signed-out
 * visitor's client, which is refused everything.
 */
export function d1UserClient(userId: string | null, db: D1DatabaseLike = getD1Binding()): DbClient {
  return userId ? createD1Client(db, { userId }) : createD1Client(db, { userId: null, anonymous: true });
}

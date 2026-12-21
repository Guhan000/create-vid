import type { DbClient, DbMany, DbMaybe, DbOne, DbWrite, Insert, Row, Update } from "./client";

// product_references: the user's UGC product library. Service-role only, so
// every function takes the owner's id and filters by it.

type ProductListRow = Pick<Row<"product_references">, "id" | "user_id" | "object_key" | "angle_object_keys" | "name"
  | "interaction" | "analysis" | "analysis_model" | "status" | "created_at" | "last_used_at">;

const COLUMNS = "id, user_id, object_key, angle_object_keys, name, interaction, analysis, analysis_model, status, created_at, last_used_at";

export async function findProductByObjectKey(db: DbClient, userId: string, objectKey: string): Promise<DbMaybe<ProductListRow>> {
  return db.from("product_references").select(COLUMNS)
    .eq("user_id", userId).eq("object_key", objectKey).maybeSingle();
}

export async function findProduct(db: DbClient, userId: string, id: string): Promise<DbMaybe<ProductListRow>> {
  return db.from("product_references").select(COLUMNS)
    .eq("user_id", userId).eq("id", id).maybeSingle();
}

/** Most recently used first; `limit` is clamped to 1–50. */
export async function listRecentProducts(db: DbClient, userId: string, limit: number): Promise<DbMany<ProductListRow>> {
  return db.from("product_references").select(COLUMNS)
    .eq("user_id", userId).order("last_used_at", { ascending: false }).limit(Math.min(50, Math.max(1, limit)));
}

/** Inserts or replaces the user's product for this upload key; returns the row. */
export async function upsertProduct(db: DbClient, row: Insert<"product_references">): Promise<DbOne<ProductListRow>> {
  return db.from("product_references").upsert(row, { onConflict: "user_id,object_key" }).select(COLUMNS).single();
}

export async function updateProduct(db: DbClient, userId: string, id: string, patch: Update<"product_references">): Promise<DbWrite> {
  return db.from("product_references")
    .update(patch).eq("user_id", userId).eq("id", id);
}

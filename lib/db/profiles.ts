import type { DbClient, DbWrite, Insert } from "./client";

export async function upsertProfile(db: DbClient, profile: Insert<"profiles">): Promise<DbWrite> {
  return db.from("profiles").upsert(profile, { onConflict: "id" });
}

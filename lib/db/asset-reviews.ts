import type { DbClient, DbMany, DbWrite, Insert, Row } from "./client";

// video_asset_reviews: quality reviews of generated scene images, one per
// (generation_id, asset_id).

export async function listAssetReviews(db: DbClient, generationId: string): Promise<DbMany<Row<"video_asset_reviews">>> {
  return db.from("video_asset_reviews")
    .select("*")
    .eq("generation_id", generationId);
}

/** The user's reviews for one generation, in scene order. */
export async function listOwnedAssetReviews(db: DbClient, generationId: string, userId: string): Promise<DbMany<Row<"video_asset_reviews">>> {
  return db.from("video_asset_reviews").select("*")
    .eq("generation_id", generationId).eq("user_id", userId).order("scene_index");
}

export async function upsertAssetReview(db: DbClient, row: Insert<"video_asset_reviews">): Promise<DbWrite> {
  return db.from("video_asset_reviews").upsert(row, { onConflict: "generation_id,asset_id" });
}

import type { DbClient, DbMany, DbMaybe, DbWrite, Insert, Row } from "./client";

// video_generation_jobs: provider jobs (Replicate etc.) started for a generation,
// keyed by (generation_id, job_key), so a retried step resumes the same job.

type Job = Row<"video_generation_jobs">;

export async function getVideoJob(
  db: DbClient, generationId: string, jobKey: string,
): Promise<DbMaybe<Pick<Job, "external_id" | "model_id" | "data" | "created_at">>> {
  return db.from("video_generation_jobs")
    .select("external_id, model_id, data, created_at")
    .eq("generation_id", generationId)
    .eq("job_key", jobKey)
    .maybeSingle();
}

export async function upsertVideoJob(db: DbClient, row: Insert<"video_generation_jobs">): Promise<DbWrite> {
  return db.from("video_generation_jobs").upsert(row, { onConflict: "generation_id,job_key" });
}

export async function deleteVideoJob(db: DbClient, generationId: string, jobKey: string): Promise<DbWrite> {
  return db.from("video_generation_jobs")
    .delete()
    .eq("generation_id", generationId)
    .eq("job_key", jobKey);
}

/** Which models each job of a generation used (for the provider cost estimate). */
export async function listVideoJobModels(db: DbClient, generationId: string): Promise<DbMany<Pick<Job, "job_key" | "model_id" | "provider">>> {
  return db.from("video_generation_jobs").select("job_key, model_id, provider").eq("generation_id", generationId);
}

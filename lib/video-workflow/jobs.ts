import { createAdminClient } from "@/lib/supabase/admin";
import { deleteVideoJob, getVideoJob, upsertVideoJob } from "@/lib/db/video-jobs";
import type { VideoGenerationJobRow } from "@/lib/types/database";

/** Identifies one paid provider job within a generation, stable across retries. */
export type WorkflowJobKey = { generationId: string; jobKey: string };

export type RecordedJob = Pick<VideoGenerationJobRow, "external_id" | "model_id" | "data" | "created_at">;

export async function findWorkflowJob(key: WorkflowJobKey): Promise<RecordedJob | null> {
  const { data, error } = await getVideoJob(createAdminClient(), key.generationId, key.jobKey);
  if (error) throw new Error(`Could not read workflow job ${key.jobKey}: ${error.message}`);
  return data;
}

/** Record a job right after the provider accepts it, before any waiting. */
export async function recordWorkflowJob(key: WorkflowJobKey, job: {
  provider: VideoGenerationJobRow["provider"];
  externalId: string;
  modelId?: string | null;
  data?: Record<string, unknown> | null;
}): Promise<void> {
  const { error } = await upsertVideoJob(createAdminClient(), {
    generation_id: key.generationId,
    job_key: key.jobKey,
    provider: job.provider,
    external_id: job.externalId,
    model_id: job.modelId ?? null,
    data: job.data ?? null,
    created_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Could not record workflow job ${key.jobKey}: ${error.message}`);
}

/** Drop a job that failed or expired so the next attempt starts a new one. */
export async function forgetWorkflowJob(key: WorkflowJobKey): Promise<void> {
  const { error } = await deleteVideoJob(createAdminClient(), key.generationId, key.jobKey);
  if (error) throw new Error(`Could not clear workflow job ${key.jobKey}: ${error.message}`);
}

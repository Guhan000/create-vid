"use server";

import { createClient } from "@/lib/supabase/server";
import type {
  VideoGenerationScene,
  VideoGenerationStatus,
  VideoGenerationStep,
  VideoGenerationAspectId,
  VideoGenerationVideoTypeId,
} from "@/lib/types/database";
import type { VideoHistoryItem } from "./types";

/** Fields we need to render the history card. Keep in sync with VideoHistoryItem. */
const HISTORY_SELECT = [
  "id",
  "title",
  "prompt",
  "status",
  "current_step",
  "error_message",
  "scenes",
  "video_url",
  "video_duration_secs",
  "aspect",
  "video_type",
  "duration_seconds",
  "created_at",
  "completed_at",
].join(", ");

type HistoryRow = {
  id: string;
  title: string | null;
  prompt: string;
  status: VideoGenerationStatus;
  current_step: VideoGenerationStep | null;
  error_message: string | null;
  scenes: VideoGenerationScene[] | null;
  video_url: string | null;
  video_duration_secs: number | null;
  aspect: VideoGenerationAspectId;
  video_type: VideoGenerationVideoTypeId;
  duration_seconds: 30 | 60 | 90;
  created_at: string;
  completed_at: string | null;
};

/** First scene image URL, if any. */
function pickThumbnail(scenes: VideoGenerationScene[] | null): string | null {
  if (!scenes || scenes.length === 0) {
    return null;
  }
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  for (const scene of sorted) {
    if (scene.image?.url) {
      return scene.image.url;
    }
  }
  return null;
}

function rowToItem(row: HistoryRow): VideoHistoryItem {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    status: row.status,
    currentStep: row.current_step,
    errorMessage: row.error_message,
    thumbnailUrl: pickThumbnail(row.scenes),
    videoUrl: row.video_url,
    videoDurationSecs: row.video_duration_secs,
    aspect: row.aspect,
    videoType: row.video_type,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export async function listMyVideoHistory(): Promise<VideoHistoryItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("video_generations")
    .select(HISTORY_SELECT)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  if (error || !data) {
    return [];
  }

  return (data as unknown as HistoryRow[]).map(rowToItem);
}

export async function deleteVideoGeneration(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }
  const { error } = await supabase
    .from("video_generations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

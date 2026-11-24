// The client module only, not "@/inngest" (the index also imports every
// pipeline function, which pulled the whole video pipeline, ElevenLabs and the
// Remotion Lambda client into each dashboard page's server bundle). Same
// singleton: the index re-exports this exact object.
import { inngest } from "@/inngest/client";
import type { VideoGenerationWorkflowPayload } from "@/lib/video-workflow/types";
import type { AiWorkflowPayload } from "@/lib/video-workflow/ai-payloads";

/** Payloads both orchestrators accept: narrated, AI Film and AI Clip. */
type DispatchablePayload = VideoGenerationWorkflowPayload | AiWorkflowPayload;

type DispatchProvider = "cloudflare" | "inngest";

export type VideoWorkflowDispatchResult = {
  provider: DispatchProvider;
  instanceId?: string;
};

function workflowBaseUrl(): string {
  const url = process.env.VIDEO_WORKFLOW_URL?.trim();
  if (!url) {
    throw new Error("Missing VIDEO_WORKFLOW_URL for Cloudflare video workflow.");
  }
  return url.replace(/\/+$/, "");
}

function workflowSecret(): string {
  const secret = process.env.VIDEO_WORKFLOW_TRIGGER_SECRET?.trim();
  if (!secret) {
    throw new Error("Missing VIDEO_WORKFLOW_TRIGGER_SECRET.");
  }
  return secret;
}

async function dispatchToInngest(
  payload: DispatchablePayload,
): Promise<VideoWorkflowDispatchResult> {
  await inngest.send({
    name: "app/video.generation.requested",
    data: payload,
  });
  return { provider: "inngest" };
}

async function dispatchToCloudflare(
  payload: DispatchablePayload,
): Promise<VideoWorkflowDispatchResult> {
  const response = await fetch(`${workflowBaseUrl()}/start`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${workflowSecret()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; instanceId?: string; error?: string }
    | null;

  if (!response.ok || !body?.ok) {
    throw new Error(
      body?.error ??
        `Cloudflare video workflow start failed (${response.status}).`,
    );
  }

  return { provider: "cloudflare", instanceId: body.instanceId };
}

export async function dispatchVideoGenerationWorkflow(
  payload: DispatchablePayload,
): Promise<VideoWorkflowDispatchResult> {
  if (process.env.VIDEO_ORCHESTRATOR !== "cloudflare") {
    return await dispatchToInngest(payload);
  }

  try {
    return await dispatchToCloudflare(payload);
  } catch (error) {
    if (process.env.VIDEO_ORCHESTRATOR_FALLBACK === "inngest") {
      return await dispatchToInngest(payload);
    }
    throw error;
  }
}

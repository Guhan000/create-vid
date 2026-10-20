import { handleExecutorRequest } from "@/lib/video-workflow/executor";

export const runtime = "nodejs";

// Rollback path only: the workflow normally reaches the dedicated executor
// Worker over a service binding (workers/video-executor.ts).
export const POST = handleExecutorRequest;

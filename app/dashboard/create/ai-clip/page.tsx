import { EmptyState } from "@/app/components/ui/EmptyState";
import { ButtonLink } from "@/app/components/ui/Button";
import { AiClipForm } from "@/app/dashboard/components/ai-clip/AiClipForm";
import { loadAiClipPrefill } from "@/lib/ai-clip/prefill";
import { getRequestAuth } from "@/lib/supabase/server";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import { Film } from "lucide-react";

export default async function AiClipCreatePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; as?: string; prompt?: string | string[] }>;
}): Promise<React.ReactElement> {
  const { user } = await getRequestAuth();
  if (!user || !aiModesEnabledFor(user.id)) {
    return (
      <div className="mx-auto flex w-full max-w-workspace flex-1 items-center justify-center py-12">
        <EmptyState
          icon={<Film />}
          title="AI Clip is coming soon"
          description="Clips from Seedance, Kling, Wan, Grok and P-Video, each with its own sound. It isn't available on your account yet."
          action={<ButtonLink href="/dashboard/create/faceless" variant="secondary">Create a faceless video</ButtonLink>}
        />
      </div>
    );
  }
  const { from, as, prompt } = await searchParams;
  const prefill = await loadAiClipPrefill(user.id, from, as);
  // ?prompt= from the free AI video prompt generator (ignored when a source prefill exists).
  const initialPrompt = !prefill && typeof prompt === "string" ? prompt.trim() || undefined : undefined;
  // Remount when the source changes, so "Start fresh" fully resets the form.
  return <AiClipForm key={prefill ? `${prefill.mode}-${prefill.sourceId}` : initialPrompt ? "prompt" : "new"} prefill={prefill} initialPrompt={initialPrompt} />;
}

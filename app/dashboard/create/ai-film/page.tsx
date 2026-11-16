import { EmptyState } from "@/app/components/ui/EmptyState";
import { ButtonLink } from "@/app/components/ui/Button";
import { AiFilmForm } from "@/app/dashboard/components/ai-film/AiFilmForm";
import { loadAiFilmPrefill } from "@/lib/ai-film/prefill";
import { aiFilmQualityV3Enabled } from "@/lib/ai-film/quality";
import { getRequestAuth } from "@/lib/supabase/server";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import { Clapperboard } from "lucide-react";

export default async function AiFilmCreatePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; as?: string }>;
}): Promise<React.ReactElement> {
  const { user } = await getRequestAuth();
  if (!user || !aiModesEnabledFor(user.id)) {
    return (
      <div className="mx-auto flex w-full max-w-workspace flex-1 items-center justify-center py-12">
        <EmptyState
          icon={<Clapperboard />}
          title="AI Film is coming soon"
          description="Short films where characters speak with their own voices. It isn't available on your account yet."
          action={<ButtonLink href="/dashboard/create/faceless" variant="secondary">Create a faceless video</ButtonLink>}
        />
      </div>
    );
  }
  const { from, as } = await searchParams;
  const prefill = await loadAiFilmPrefill(user.id, from, as);
  // Remount when the source changes, so "Start fresh" fully resets the form.
  // AI Film quality v3 (story engine + exact length) when its switch is on for this app.
  return <AiFilmForm key={prefill ? `${prefill.mode}-${prefill.sourceId}` : "new"} prefill={prefill} storyEngine={aiFilmQualityV3Enabled()} />;
}

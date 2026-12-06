/**
 * Voices a user can give a saved character (R3 · C2): the account's
 * ElevenLabs voices from the R2 snapshot the engine also reads, each with
 * its pre-made preview MP3 (no TTS call to browse or listen).
 */
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { loadVoiceCatalog, voicePreviewPath } from "@/lib/elevenlabs/voice-catalog";

export type StudioVoice = { id: string; name: string; hint: string; previewUrl: string };

const label = (labels: Record<string, string>, k: string) => (labels[k] ? labels[k].replace(/_/g, " ") : "");

export async function studioVoices(): Promise<StudioVoice[]> {
  const voices = (await loadVoiceCatalog().catch(() => null)) ?? [];
  return voices.slice(0, 80).map((v) => ({
    id: v.voiceId,
    name: v.name,
    hint: [label(v.labels, "gender"), label(v.labels, "age"), label(v.labels, "accent")].filter(Boolean).join(", "),
    previewUrl: dashboardAssetUrl(voicePreviewPath(v.voiceId)),
  }));
}

/** User-facing names for Classic generator families (UGC / 3D renames included). */
const FAMILY_LABELS: Record<string, string> = {
  faceless: "Faceless",
  avatar: "UGC",
  talking_character: "3D Character",
  gameplay: "Gameplay",
  fake_text: "Fake text",
  reddit_text: "Reddit story",
  ai_film: "AI Film",
  ai_clip: "AI Clip",
};

export function familyLabel(family: string): string {
  return FAMILY_LABELS[family] ?? family.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function formatDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
}

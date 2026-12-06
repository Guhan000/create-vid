"use server";

/**
 * Lab (R1a · A6, owner only): one idea planned on several tiers side by
 * side. Each tier is its own episode in the same lab group; rendering and
 * numbers happen on each episode's Make page.
 */
import type { CreateBrief } from "@/lib/studio/make";
import type { StudioTier } from "@/lib/studio/catalog";

export async function labCreateAction(raw: Partial<CreateBrief>, tiers: StudioTier[]): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  const [{ getStudioUser }, { getStudioD1 }, { isLabUser }, { checkBrief }, { createEpisode }, { engineConfigured }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/lab"),
    import("@/lib/studio/make"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/engine-client"),
  ]);
  const user = await getStudioUser();
  if (!user || !isLabUser(user.email)) return { ok: false, error: "Not available." };
  if (!engineConfigured()) return { ok: false, error: "The engine isn't connected (STUDIO_ENGINE_URL, STUDIO_ENGINE_TOKEN)." };
  const picked = [...new Set(tiers)].filter((t): t is StudioTier => ["good", "better", "best"].includes(t));
  if (!picked.length) return { ok: false, error: "Pick at least one tier." };
  const checked = checkBrief(user.id, raw);
  if (!checked.ok) return checked;
  const d1 = await getStudioD1();
  const lab = crypto.randomUUID().slice(0, 8);
  const ids: string[] = [];
  for (const tier of picked) ids.push(await createEpisode(d1, user.id, { ...checked.brief, tier }, { lab }));
  return { ok: true, ids };
}

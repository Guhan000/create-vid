import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabView } from "./LabView";

export const metadata: Metadata = { title: "Lab" };

/** Owner-only: the same idea across tiers, with cost, time and the raw plan (R1a · A6). */
export default async function LabPage() {
  const [{ requireStudioUser }, { getStudioD1 }, { isLabUser }, { labEpisodes }, { r2PublicUrl }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/lab"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/media"),
  ]);
  const user = await requireStudioUser("/lab");
  if (!isLabUser(user.email)) notFound();
  const rows = await labEpisodes(await getStudioD1(), user.id);
  const groups = [...new Set(rows.map((r) => r.lab))].map((lab) => {
    const eps = rows.filter((r) => r.lab === lab);
    return {
      lab,
      input: eps[0]?.input ?? "",
      createdAt: eps[0]?.createdAt ?? "",
      episodes: eps
        .sort((a, b) => ["good", "better", "best"].indexOf(a.tier) - ["good", "better", "best"].indexOf(b.tier))
        .map((e) => ({
          id: e.id,
          tier: e.tier,
          status: e.status,
          title: e.title,
          estimate: e.estimateCredits,
          beats: e.plan?.beats.length ?? 0,
          seconds: e.plan ? e.plan.beats.reduce((a, b) => a + b.seconds, 0) : e.targetSeconds,
          usd: e.totals?.usd ?? null,
          credits: e.totals?.credits ?? null,
          runSeconds: e.runSeconds,
          video: r2PublicUrl(e.output),
          aspect: e.aspect,
        })),
    };
  });
  return <LabView groups={groups} />;
}

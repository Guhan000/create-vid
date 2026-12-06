import type { Metadata } from "next";
import { PageHeader } from "../_components/PageHeader";
import { PresetGallery } from "../_components/PresetGallery";
import { pageWrap } from "../_components/ui";

export const metadata: Metadata = { title: "Presets" };

/** Every preset (R2b · B3). `?preset=<id>` opens that preset's sheet ("Make another"). */
export default async function PresetsPage({ searchParams }: { searchParams: Promise<{ preset?: string }> }) {
  const [{ preset }, { requireStudioUser }, { getStudioD1 }, { userDb }, { presetRows }, { visiblePresets }, { presetCreditsFor }, { isLabUser }] = await Promise.all([
    searchParams,
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/make-store"),
    import("@/lib/studio/presets"),
    import("@/lib/studio/preset-credits"),
    import("@/lib/studio/lab"),
  ]);
  const user = await requireStudioUser("/presets");
  const d1 = await getStudioD1();
  const [account, rows] = await Promise.all([userDb(d1, user.id).credits.account(), presetRows(d1).catch(() => [])]);
  const ids = visiblePresets(rows).map((p) => p.id);
  const credits = await presetCreditsFor(ids, account?.planId ?? null, isLabUser(user.email));
  return (
    <div className={`${pageWrap} gap-8`}>
      <PageHeader title="Presets" line="Pick one, add your twist, and see the plan before you spend." />
      <PresetGallery ids={ids} credits={credits} planId={account?.planId ?? null} layout="grid" openId={preset ?? null} />
    </div>
  );
}

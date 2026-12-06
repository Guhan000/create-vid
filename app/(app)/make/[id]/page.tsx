import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MakeScreen } from "./MakeScreen";

export const metadata: Metadata = { title: "Make" };

/** Plan → Render → Result for one episode (R1a · A6). */
export default async function MakePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ run?: string }> }) {
  const [{ id }, { run }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, { makeView }, { refreshAccount }, { isLabUser }, { projectPreset }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/make-view"),
    import("@/lib/credits/ledger"),
    import("@/lib/studio/lab"),
    import("@/lib/studio/make-store"),
  ]);
  const user = await requireStudioUser(`/make/${id}`);
  const d1 = await getStudioD1();
  const lab = isLabUser(user.email);
  const [view, account] = await Promise.all([makeView(d1, user.id, id, { runHint: run, withTotals: lab }), refreshAccount(d1, user.id).catch(() => null)]);
  if (!view) notFound();
  const presetId = await projectPreset(d1, user.id, view.episode.projectId).catch(() => null);
  return <MakeScreen key={id} initial={view} balance={account?.balance ?? null} lab={lab} presetId={presetId} />;
}

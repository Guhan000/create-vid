import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HourglassMedium } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../../_components/EmptyState";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: "Edit" };

/** The timeline editor for one video (R4 · E3). */
export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, { editorView }, { refreshAccount }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/studio/editor"),
    import("@/lib/credits/ledger"),
  ]);
  const user = await requireStudioUser(`/studio/${id}`);
  const d1 = await getStudioD1();
  // R7 · L-D14: a long video's cut opens its own page ("Edit a chapter, then Put together again").
  const kind = await d1.prepare("SELECT kind FROM studio_episodes WHERE id = ? AND user_id = ?").bind(id, user.id).first<{ kind: string }>();
  if (kind?.kind === "cut") redirect(`/make/${id}`);
  const [view, account] = await Promise.all([editorView(d1, user.id, id), refreshAccount(d1, user.id).catch(() => null)]);
  if (!view) notFound();
  if (!view.timeline) {
    return (
      <EmptyState
        icon={HourglassMedium}
        title="Not ready to edit yet"
        line="The editor opens once the video has been made. Make it first, then come back here."
        action={{ href: `/make/${id}`, label: "Go to the video" }}
      />
    );
  }
  return <Editor key={id} initial={{ ...view, timeline: view.timeline }} balance={account?.balance ?? null} />;
}

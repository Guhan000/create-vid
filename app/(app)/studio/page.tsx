import type { Metadata } from "next";
import Link from "next/link";
import { FilmSlate, PencilSimpleLine } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";
import { PageHeader } from "../_components/PageHeader";
import { focusRing, pageWrap } from "../_components/ui";

export const metadata: Metadata = { title: "Studio" };

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (!Number.isFinite(s)) return "";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/** Studio (R4 · E3): your recent videos to edit on the timeline. */
export default async function Page() {
  const [{ requireStudioUser }, { getStudioD1 }, { editableVideos }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime"), import("@/lib/studio/editor")]);
  const user = await requireStudioUser("/studio");
  const videos = await editableVideos(await getStudioD1(), user.id).catch(() => []);
  if (!videos.length) {
    return <EmptyState icon={FilmSlate} title="Studio" line="Edit any video on a timeline: clips, captions, voice and music. Your videos show up here once they're made." action={{ href: "/home", label: "Make a video" }} />;
  }
  return (
    <div className={pageWrap}>
      <PageHeader title="Studio" line="Pick a video to edit on the timeline." />
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
        {videos.map((v) => (
          <li key={v.id}>
            <Link href={`/studio/${v.id}`} className={`group flex flex-col gap-2 rounded-xl ${focusRing}`}>
              <span className="relative block aspect-video overflow-hidden rounded-xl border border-st-line bg-st-hover">
                {v.poster ? <video src={`${v.poster}#t=0.5`} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" /> : null}
                <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <PencilSimpleLine size={26} weight="fill" className="text-st-gold" />
                </span>
              </span>
              <span className="truncate text-[14px] text-st-text">{v.title}</span>
              <span className="flex gap-2 text-[12.5px] text-st-text-3">
                <span className="font-mono">{v.aspect}</span>
                <span className="font-mono">{Math.round(v.seconds)}s</span>
                <span>{v.edited ? `Edited ${ago(v.updatedAt)}` : ago(v.updatedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

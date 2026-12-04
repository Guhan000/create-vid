import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { familyLabel, formatDuration } from "@/lib/studio/labels";
import { DeleteVideoButton } from "./DeleteVideoButton";

export const metadata: Metadata = { title: "Video" };

function cssAspect(aspect: string): string {
  const m = /^(\d+(?:\.\d+)?)[:/x](\d+(?:\.\d+)?)$/.exec(aspect.trim());
  return m ? `${m[1]} / ${m[2]}` : "9 / 16";
}

function fileName(title: string, id: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${base || `creatvid-${id.slice(0, 8)}`}.mp4`;
}

export default async function LibraryVideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
  ]);
  const user = await requireStudioUser(`/studio/library/${id}`);
  const video = await userDb(await getStudioD1(), user.id).legacyVideos.get(id);
  if (!video) notFound();
  const src = r2PublicUrl(video.videoKey);
  const title = video.title || video.prompt.split("\n")[0]?.slice(0, 80) || "Untitled";
  const meta = [
    familyLabel(video.generatorFamily),
    video.aspect,
    formatDuration(video.durationSeconds),
    new Date(video.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" }),
  ].filter(Boolean);
  const action =
    "flex h-10 items-center gap-2 rounded-full px-4 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60";

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-8">
      <Link href="/studio/library" className="flex w-fit items-center gap-2 rounded-md text-[13px] text-st-text-2 hover:text-st-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60">
        <ArrowLeft size={16} weight="light" />
        Library
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex justify-center rounded-3xl border border-st-line bg-st-surface p-3 sm:p-5">
          {src ? (
            <video
              src={src}
              controls
              playsInline
              preload="metadata"
              style={{ aspectRatio: cssAspect(video.aspect) }}
              className="max-h-[74dvh] max-w-full rounded-2xl bg-black"
            />
          ) : (
            <div className="grid aspect-[9/16] max-h-[74dvh] place-items-center text-[14px] text-st-text-3">Video file unavailable</div>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="font-st-serif text-[32px] leading-tight">{title}</h1>
            <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-st-text-3">{meta.join(" · ")}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {src ? (
              <a href={src} download={fileName(title, video.id)} className={`${action} bg-st-text font-semibold text-st-bg hover:opacity-90`}>
                <DownloadSimple size={18} weight="bold" />
                Download
              </a>
            ) : null}
            {src ? (
              <Link href={`/studio/schedule?video=${video.id}`} className={`${action} border border-st-line text-st-text hover:border-st-line-strong`}>
                <CalendarPlus size={18} weight="light" />
                Schedule
              </Link>
            ) : null}
            <DeleteVideoButton id={video.id} />
          </div>

          {video.prompt ? (
            <details className="group rounded-2xl border border-st-line p-4">
              <summary className="cursor-pointer list-none text-[13px] text-st-text-2 marker:hidden group-open:mb-3">Prompt</summary>
              <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-st-text-2">{video.prompt}</p>
            </details>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

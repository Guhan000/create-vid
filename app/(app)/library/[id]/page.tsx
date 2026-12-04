import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, CaretDown, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { block, btnGhost, btnPrimary, btnSecondary, pageWrap } from "../../_components/ui";
import { familyLabel, formatDuration } from "@/lib/studio/labels";
import { DeleteVideoButton } from "./DeleteVideoButton";
import { cn } from "@/lib/utils";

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
  const user = await requireStudioUser(`/library/${id}`);
  const video = await userDb(await getStudioD1(), user.id).legacyVideos.get(id);
  if (!video) notFound();
  const src = r2PublicUrl(video.videoKey);
  const title = video.title || video.prompt.split("\n")[0]?.slice(0, 80) || "Untitled";
  const facts = [
    { label: "Type", value: familyLabel(video.generatorFamily) },
    { label: "Aspect", value: video.aspect },
    { label: "Length", value: formatDuration(video.durationSeconds) },
    { label: "Created", value: new Date(video.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" }) },
  ].filter((f) => f.value);

  return (
    <div className={`${pageWrap} gap-6`}>
      <Link href="/library" className={cn(btnGhost, `-ml-3 h-9 w-fit px-3 text-[13px]`)}>
        <ArrowLeft size={15} weight="bold" />
        Library
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className={`${block} flex justify-center p-3 sm:p-5`}>
          {src ? (
            <video
              src={`${src}#t=0.1`}
              controls
              playsInline
              preload="metadata"
              style={{ aspectRatio: cssAspect(video.aspect) }}
              className="max-h-[74dvh] max-w-full rounded-xl bg-black"
            />
          ) : (
            <div className="grid aspect-[9/16] max-h-[74dvh] place-items-center text-[14px] text-st-text-3">Video file unavailable</div>
          )}
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
          <h1 className="st-title text-[24px] sm:text-[28px]">{title}</h1>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-st-line bg-st-line">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col gap-1 bg-st-elevated px-4 py-3">
                <dt className="text-[12px] text-st-text-3">{f.label}</dt>
                <dd className="truncate text-[14px] text-st-text">{f.value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap gap-2">
            {src ? (
              <a href={src} download={fileName(title, video.id)} className={cn(btnPrimary, `flex-1`)}>
                <DownloadSimple size={17} weight="bold" />
                Download
              </a>
            ) : null}
            {src ? (
              <Link href={`/schedule?video=${video.id}`} className={cn(btnSecondary, `flex-1`)}>
                <CalendarPlus size={17} weight="fill" />
                Schedule
              </Link>
            ) : null}
            <DeleteVideoButton id={video.id} />
          </div>

          {video.prompt ? (
            <details className={`${block} group`} open>
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] text-st-text-2 marker:hidden">
                Prompt
                <CaretDown size={12} weight="bold" className="text-st-text-3 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="whitespace-pre-wrap border-t border-st-line px-4 py-3 text-[14px] leading-relaxed text-st-text-2 [text-wrap:pretty]">{video.prompt}</p>
            </details>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

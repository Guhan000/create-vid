"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, CalendarPlus, CheckCircle, CircleNotch, FloppyDisk, PencilSimpleLine, Play, Pause, UserCircle, WarningCircle } from "@phosphor-icons/react";
import type { ReleasePlan, SeriesBible } from "@/lib/engine/series";
import type { SeriesView } from "@/lib/studio/series";
import { Segmented } from "../../_components/Segmented";
import { ShareButton } from "../../_components/Share";
import { block, btnGhost, btnPrimary, btnSecondary, pageWrap } from "../../_components/ui";
import { previouslyOnAction, saveBibleAction, saveReleaseAction, writeEpisodeAction } from "../actions";
import { BibleEditor, clock, field, label, ReleaseEditor } from "../parts";
import { SeasonCut } from "./SeasonCut";
import type { CutState } from "@/lib/studio/long";

export type WorkspaceEpisode = SeriesView["episodes"][number] & { videoUrl: string | null; scheduleHref: string | null };
export type WorkspaceCast = { id: string; name: string; look: string; faceUrl: string | null; voiceName: string | null; sampleUrl: string | null; archived: boolean };

type Tab = "episodes" | "bible" | "cast" | "schedule";

const STATUS: Record<string, string> = { draft: "Writing", planned: "Planned", rendering: "Making", ready: "Ready", failed: "Needs a fix", partial: "Needs a fix" };

const when = (iso: string, zone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(iso));

function Status({ text, tone }: { text: string; tone: "good" | "bad" | null }) {
  return (
    <p role="status" className={`min-h-5 text-[13px] ${tone === "bad" ? "text-st-danger" : "text-st-text-2"}`}>
      {text}
    </p>
  );
}

/** One series (R3 · C5): Episodes (with Write episode N), Bible, Cast and Schedule. */
export function SeriesWorkspace({
  series,
  cast,
  upcoming,
  seasonCut,
}: {
  series: Omit<SeriesView, "episodes"> & { episodes: WorkspaceEpisode[] };
  cast: WorkspaceCast[];
  upcoming: string[];
  /** R7 · L3: the season cut, if made, and its Schedule link. */
  seasonCut?: { initial: CutState | null; scheduleHref: string | null };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("episodes");
  const [direction, setDirection] = useState("");
  const [bible, setBible] = useState<SeriesBible>(series.bible);
  const [release, setRelease] = useState<ReleasePlan>(series.release);
  const [previously, setPreviously] = useState(series.previouslyOn);
  const [busy, setBusy] = useState<null | Tab | "write">(null);
  const [note, setNote] = useState<{ text: string; tone: "good" | "bad" } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const last = series.episodes[series.episodes.length - 1];
  const nextNumber = (last?.number ?? 0) + 1;
  const canWrite = !last || last.status === "ready";

  async function write() {
    setBusy("write");
    setNote(null);
    const r = await writeEpisodeAction(series.id, direction);
    if (!r.ok) {
      setBusy(null);
      setNote({ text: r.error, tone: "bad" });
      return;
    }
    router.push(`/make/${r.id}`);
  }

  async function save(kind: "bible" | "schedule") {
    setBusy(kind);
    setNote(null);
    const r = kind === "bible" ? await saveBibleAction(series.id, bible) : await saveReleaseAction(series.id, release);
    setBusy(null);
    setNote(r.ok ? { text: "Saved.", tone: "good" } : { text: r.error, tone: "bad" });
    if (r.ok) router.refresh();
  }

  async function togglePreviously(on: boolean) {
    setPreviously(on);
    const r = await previouslyOnAction(series.id, on);
    if (!r.ok) {
      setPreviously(!on);
      setNote({ text: r.error, tone: "bad" });
    }
  }

  function play(c: WorkspaceCast) {
    if (!c.sampleUrl) return;
    audio.current?.pause();
    if (playing === c.id) return setPlaying(null);
    const a = new Audio(c.sampleUrl);
    audio.current = a;
    a.onended = () => setPlaying(null);
    void a.play().then(() => setPlaying(c.id)).catch(() => setPlaying(null));
  }

  return (
    <div className={`${pageWrap} gap-6`}>
      <Link href="/series" className={`${btnGhost} -ml-3 h-9 w-fit px-3 text-[13px]`}>
        <ArrowLeft size={15} weight="bold" />
        Series
      </Link>
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="st-title text-[26px] sm:text-[30px]">{series.title}</h1>
          <p className="text-[14px] text-st-text-2">
            {series.episodes.length} {series.episodes.length === 1 ? "episode" : "episodes"} · {series.episodeSeconds} s each · {series.aspect}
          </p>
        </div>
        {series.episodes.some((e) => e.videoUrl) ? <ShareButton kind="series" id={series.id} initial={series.share} className="h-9 flex-none px-3" /> : null}
      </header>

      <Segmented
        id="series-tab"
        label="Series"
        value={tab}
        onChange={(id) => {
          setTab(id as Tab);
          setNote(null);
        }}
        items={[
          { id: "episodes", label: "Episodes" },
          { id: "bible", label: "Bible" },
          { id: "cast", label: "Cast" },
          { id: "schedule", label: "Schedule" },
        ]}
      />

      {tab === "episodes" ? (
        <div className="flex flex-col gap-6">
          <ol className="flex flex-col divide-y divide-st-line border-y border-st-line">
            {series.episodes.map((e) => (
              <li key={e.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                <span className="w-24 flex-none font-mono text-[12.5px] text-st-text-3">Episode {e.number}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link href={`/make/${e.id}`} className="w-fit text-[15px] font-semibold text-st-text hover:underline">
                    {e.title || `Episode ${e.number}`}
                  </Link>
                  {e.summary ? <p className="line-clamp-3 text-[13.5px] leading-snug text-st-text-2">{e.summary}</p> : null}
                  <span className="flex items-center gap-1.5 text-[12.5px] text-st-text-3">
                    {e.status === "ready" ? <CheckCircle size={13} weight="fill" className="text-st-success" /> : e.status === "failed" || e.status === "partial" ? <WarningCircle size={13} weight="fill" className="text-st-danger" /> : null}
                    {STATUS[e.status] ?? e.status}
                    {e.scheduledAt ? ` · Posts ${when(e.scheduledAt, series.release.timezone)}` : ""}
                  </span>
                </div>
                <div className="flex flex-none gap-2">
                  {e.status === "ready" && e.scheduleHref && !e.scheduledAt ? (
                    <Link href={e.scheduleHref} className={`${btnSecondary} h-9 text-[13px]`}>
                      <CalendarPlus size={15} weight="fill" />
                      Schedule
                    </Link>
                  ) : null}
                  {e.videoUrl ? (
                    <Link href={`/studio/${e.id}`} className={`${btnGhost} h-9 text-[13px]`}>
                      <PencilSimpleLine size={15} weight="fill" />
                      Edit
                    </Link>
                  ) : null}
                  <Link href={`/make/${e.id}`} className={`${btnGhost} h-9 text-[13px]`}>
                    Open
                  </Link>
                </div>
              </li>
            ))}
          </ol>

          <SeasonCut
            seriesId={series.id}
            initial={seasonCut?.initial ?? null}
            readyEpisodes={series.episodes.filter((e) => e.status === "ready" && e.videoUrl).length}
            aspect={series.aspect}
            scheduleHref={seasonCut?.scheduleHref ?? null}
          />

          <section className={`${block} flex flex-col gap-3 p-4 sm:p-5`}>
            <h2 className="text-[15px] font-semibold">Write episode {nextNumber}</h2>
            <label className="flex flex-col gap-1.5">
              <span className={label}>What happens next (optional)</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={direction}
                disabled={!canWrite || busy !== null}
                onChange={(e) => setDirection(e.target.value)}
                placeholder="Leave it empty and the story picks up where the last episode ended."
                className={`${field} resize-y`}
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-st-text-2">
                <input type="checkbox" checked={previously} onChange={(e) => void togglePreviously(e.target.checked)} className="size-4 accent-[var(--st-gold)]" />
                Start with &quot;Previously on…&quot;
              </label>
              <button type="button" onClick={() => void write()} disabled={!canWrite || busy !== null} className={btnPrimary}>
                {busy === "write" ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <PencilSimpleLine size={16} weight="fill" />}
                Write episode {nextNumber}
              </button>
            </div>
            {!canWrite && last ? <p className="text-[13px] text-st-text-3">Finish episode {last.number} first, so the next one can pick up from its ending.</p> : null}
          </section>
          <Status text={note?.text ?? ""} tone={note?.tone ?? null} />
        </div>
      ) : null}

      {tab === "bible" ? (
        <section className="flex max-w-3xl flex-col gap-5">
          <p className="text-[13.5px] text-st-text-2">Every new episode follows the bible. After each episode it updates the plot and the open threads on its own{series.bible.version ? ` (version ${series.bible.version})` : ""}.</p>
          <BibleEditor value={bible} onChange={setBible} disabled={busy !== null} />
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void save("bible")} disabled={busy !== null} className={btnPrimary}>
              {busy === "bible" ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FloppyDisk size={16} weight="fill" />}
              Save bible
            </button>
            <Status text={note?.text ?? ""} tone={note?.tone ?? null} />
          </div>
        </section>
      ) : null}

      {tab === "cast" ? (
        <section className="flex flex-col gap-4">
          {cast.length ? (
            <ul className="flex flex-col divide-y divide-st-line border-y border-st-line">
              {cast.map((c) => (
                <li key={c.id} className="flex items-center gap-3.5 py-3">
                  {c.faceUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- R2 media
                    <img src={c.faceUrl} alt="" className="size-12 flex-none rounded-full object-cover" />
                  ) : (
                    <UserCircle size={48} weight="fill" className="flex-none text-st-text-3" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-st-text">{c.name}</span>
                    {c.look ? <span className="line-clamp-1 text-[13px] text-st-text-2">{c.look}</span> : null}
                    <span className="text-[12.5px] text-st-text-3">{c.voiceName ?? "No voice"}{c.archived ? " · archived in your library" : ""}</span>
                  </div>
                  {c.sampleUrl ? (
                    <button type="button" aria-label={playing === c.id ? `Stop ${c.name}'s voice` : `Play ${c.name}'s voice`} onClick={() => play(c)} className={`${btnGhost} size-10 px-0`}>
                      {playing === c.id ? <Pause size={16} weight="fill" /> : <Play size={16} weight="fill" />}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-st-text-2">No saved characters in this series yet.</p>
          )}
          <p className="text-[13px] text-st-text-3">
            Edit faces, looks and voices in{" "}
            <Link href="/library?tab=characters" className="text-st-text-2 underline hover:text-st-text">
              your characters
            </Link>
            . Every new episode uses them.
          </p>
        </section>
      ) : null}

      {tab === "schedule" ? (
        <section className="flex max-w-2xl flex-col gap-5">
          <ReleaseEditor value={release} onChange={setRelease} disabled={busy !== null} />
          {release.cadence !== "manual" && upcoming.length ? (
            <div className="flex flex-col gap-1.5 border-t border-st-line pt-4">
              <span className={label}>Next slots</span>
              <ul className="flex flex-col gap-1 text-[14px] text-st-text">
                {upcoming.map((u) => (
                  <li key={u}>{when(u, series.release.timezone)}</li>
                ))}
              </ul>
              <span className="text-[12.5px] text-st-text-3">
                Saved plan: {clock(series.release.timeLocal)}. Each finished episode gets a Schedule button with the next free slot. Posting itself stays a tap for now.
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void save("schedule")} disabled={busy !== null} className={btnPrimary}>
              {busy === "schedule" ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FloppyDisk size={16} weight="fill" />}
              Save schedule
            </button>
            <Status text={note?.text ?? ""} tone={note?.tone ?? null} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

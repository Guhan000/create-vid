"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CalendarBlank,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  CheckCircle,
  DotsThree,
  Plus,
  Prohibit,
  SignOut,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { block, btnGhost, btnIcon, btnPrimary, btnSecondary, focusRing as focus, pageWrap } from "../_components/ui";
import { cancelPost, disconnectChannel, retryTarget } from "./actions";
import { Composer } from "./Composer";
import { PLATFORMS, PlatformIcon, StatusBadge, UPCOMING, platformOf } from "./platforms";
import type { ActionResult, ChannelAccount, ScheduleData, SchedulePost, SchedulePrefill } from "./types";
import { cn } from "@/lib/utils";

const noop = () => () => {};
/** True after hydration: dates are laid out in the viewer's own time zone. */
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
const phoneQuery = "(max-width: 639px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(phoneQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** Phones default to the list; the month grid needs a wide screen. */
const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(phoneQuery).matches, () => false);

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Confirm = { title: string; line: string; action: string; run: () => Promise<ActionResult> };

export function ScheduleView({ data, notice, openVideoId, prefill = null }: { data: ScheduleData; notice: { tone: "good" | "bad"; text: string } | null; openVideoId: string | null; prefill?: SchedulePrefill | null }) {
  const router = useRouter();
  const mounted = useMounted();
  const phone = usePhone();
  const [picked, setView] = useState<"month" | "list" | null>(null);
  const view = picked ?? (phone ? "list" : "month");
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [composer, setComposer] = useState<{ open: boolean; videoId: string | null; day: Date | null }>({ open: Boolean(openVideoId), videoId: openVideoId, day: null });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [message, setMessage] = useState(notice);
  const [pending, start] = useTransition();

  const connected = data.accounts.filter((a) => a.status === "connected");
  const canPost = data.videos.length > 0 && connected.some((a) => data.availability[a.platform]);
  const detail = data.posts.find((p) => p.id === detailId) ?? null;
  const upcoming = data.posts.filter((p) => UPCOMING.includes(p.status)).slice(0, 6);
  const attention = data.posts.filter((p) => p.status === "failed" || p.status === "partially_published");
  const byDay = useMemo(() => {
    const m = new Map<string, SchedulePost[]>();
    for (const p of data.posts) {
      const k = dayKey(new Date(p.scheduledAt));
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return m;
  }, [data.posts]);

  function run(fn: () => Promise<ActionResult>, done?: string) {
    start(async () => {
      const r = await fn();
      setConfirm(null);
      if (!r.ok) return setMessage({ tone: "bad", text: r.error });
      if (done) setMessage({ tone: "good", text: done });
      router.refresh();
    });
  }

  function openComposer(day: Date | null = null, videoId: string | null = null) {
    if (!canPost) {
      setMessage({ tone: "bad", text: data.videos.length ? "Connect a channel first." : "Make a video first. Only finished videos can be scheduled." });
      return;
    }
    setComposer({ open: true, videoId, day });
  }

  return (
    <div className={`${pageWrap} gap-8`}>
      <PageHeader title="Schedule" line="Plan your posts and publish to every channel automatically.">
        <button type="button" onClick={() => router.refresh()} aria-label="Refresh" className={btnIcon}>
          <ArrowsClockwise size={17} weight="bold" />
        </button>
        <button type="button" onClick={() => openComposer()} className={btnPrimary}>
          <Plus size={16} weight="bold" />
          New post
        </button>
      </PageHeader>

      {message ? (
        <div
          role="status"
          className={`-mt-2 flex items-start gap-3 rounded-xl border px-4 py-3 text-[14px] ${message.tone === "good" ? "border-st-success/25 bg-st-success/10 text-st-success" : "border-st-danger/25 bg-st-danger/10 text-st-danger"}`}
        >
          {message.tone === "good" ? <CheckCircle size={18} weight="fill" className="mt-px flex-none" /> : <WarningCircle size={18} weight="fill" className="mt-px flex-none" />}
          <span className="flex-1">{message.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setMessage(null)} className={`-m-1 grid size-7 place-items-center rounded-md opacity-80 hover:opacity-100 ${focus}`}>
            <X size={14} weight="bold" />
          </button>
        </div>
      ) : null}

      <Channels data={data} onDisconnect={(a) => setConfirm({ title: `Disconnect ${a.name}?`, line: "CreatVid's access is revoked, and posts still waiting for this account are cancelled.", action: "Disconnect", run: () => disconnectChannel(a.id) })} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Calendar" className={`${block} flex min-w-0 flex-col`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-st-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className={cn(btnIcon, `size-9`)}>
                <CaretLeft size={15} weight="bold" />
              </button>
              <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className={cn(btnIcon, `size-9`)}>
                <CaretRight size={15} weight="bold" />
              </button>
              <h2 className="ml-2 min-w-[140px] text-[16px] font-semibold" aria-live="polite">
                {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h2>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                }}
                className={cn(btnGhost, `h-8 px-3 text-[13px]`)}
              >
                Today
              </button>
            </div>
            <Segmented id="schedule-view" label="View" size="sm" value={view} onChange={(v) => setView(v as "month" | "list")} items={[{ id: "month", label: "Month" }, { id: "list", label: "List" }]} />
          </div>
          {!mounted ? (
            <div className="h-[520px]" />
          ) : view === "month" ? (
            <MonthGrid month={month} byDay={byDay} onOpen={setDetailId} onAdd={(d) => openComposer(d)} />
          ) : (
            <PostList posts={data.posts} onOpen={setDetailId} onAdd={() => openComposer()} />
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <SideList title="Up next" empty="Nothing scheduled yet." posts={mounted ? upcoming : []} onOpen={setDetailId} />
          {attention.length ? <SideList title="Needs attention" empty="" posts={mounted ? attention.slice(0, 5) : []} onOpen={setDetailId} /> : null}
        </aside>
      </div>

      {composer.open ? (
        <Composer
          data={data}
          initialVideoId={composer.videoId}
          initialDay={composer.day}
          prefill={composer.videoId && composer.videoId === openVideoId ? prefill : null}
          onClose={() => setComposer({ open: false, videoId: null, day: null })}
          onDone={() => {
            setComposer({ open: false, videoId: null, day: null });
            setMessage({ tone: "good", text: "Post scheduled." });
            if (openVideoId) router.replace("/schedule", { scroll: false });
            router.refresh();
          }}
        />
      ) : null}

      <PostDialog
        post={detail}
        video={detail ? (data.videos.find((v) => v.id === detail.videoId) ?? null) : null}
        busy={pending}
        onClose={() => setDetailId(null)}
        onRetry={(id) => run(() => retryTarget(id), "Retry queued.")}
        onCancel={(p) => setConfirm({ title: "Cancel this post?", line: "Channels that have not published yet are skipped. Published posts stay up.", action: "Cancel post", run: () => cancelPost(p.id) })}
      />

      <Dialog.Root open={confirm !== null} onOpenChange={(o) => !o && !pending && setConfirm(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/70 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
          <Dialog.Content className="st-pop studio-root fixed left-1/2 top-1/2 z-[60] w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-st-line bg-st-elevated p-6 shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
            <Dialog.Title className="text-[18px] font-semibold">{confirm?.title}</Dialog.Title>
            <Dialog.Description className="mt-1.5 text-[14px] leading-relaxed text-st-text-2">{confirm?.line}</Dialog.Description>
            <div className="mt-6 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button type="button" disabled={pending} className={btnGhost}>
                  Keep
                </button>
              </Dialog.Close>
              <button type="button" disabled={pending} onClick={() => confirm && run(confirm.run)} className="h-10 rounded-xl bg-st-danger px-5 text-[14px] font-semibold text-st-ink transition-opacity hover:opacity-90 disabled:opacity-50">
                {pending ? "Working…" : confirm?.action}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

/* ── Channels ─────────────────────────────────────────────────────────── */

function Channels({ data, onDisconnect }: { data: ScheduleData; onDisconnect: (a: ChannelAccount) => void }) {
  return (
    <section aria-labelledby="channels-h" className="flex flex-col gap-4">
      <h2 id="channels-h" className="text-[17px] font-semibold tracking-[-0.01em]">
        Channels
      </h2>
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-5">
        {PLATFORMS.map((p, i) => {
          const accounts = data.accounts.filter((a) => a.platform === p.id);
          const available = data.availability[p.id];
          return (
            <li key={p.id} style={{ "--i": i } as React.CSSProperties} className={`st-rise ${block} flex w-[248px] flex-none flex-col gap-4 p-4 sm:w-auto`}>
              <div className="flex items-center gap-3">
                <PlatformIcon platform={p.id} size={26} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14.5px] font-semibold">{p.label}</span>
                  <span className="text-[12.5px] text-st-text-3">{p.hint}</span>
                </div>
                {accounts.length ? <span className="font-mono text-[12px] text-st-text-3">{accounts.length}</span> : null}
              </div>

              {accounts.length ? (
                <ul className="flex flex-col gap-1">
                  {accounts.map((a) => (
                    <li key={a.id} className="flex h-10 items-center gap-2.5 rounded-lg bg-st-hover pl-2 pr-1">
                      <span className="grid size-6 flex-none place-items-center overflow-hidden rounded-full bg-st-active text-[11px] font-semibold">
                        {a.picture ? (
                          // eslint-disable-next-line @next/next/no-img-element -- provider avatar, any host
                          <img src={a.picture} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          a.name.replace(/^@/, "").slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px]">{a.name}</span>
                      {a.status !== "connected" ? <span className="flex-none text-[11.5px] text-st-danger">Reconnect</span> : null}
                      <Menu.Root>
                        <Menu.Trigger asChild>
                          <button type="button" aria-label={`Options for ${a.name}`} className={`grid size-8 flex-none place-items-center rounded-md text-st-text-3 hover:bg-st-active hover:text-st-text ${focus}`}>
                            <DotsThree size={18} weight="bold" />
                          </button>
                        </Menu.Trigger>
                        <Menu.Portal>
                          <Menu.Content align="end" sideOffset={6} className="st-pop studio-root z-[30] min-w-48 rounded-xl border border-st-line bg-st-elevated p-1 text-[14px] shadow-[0_20px_48px_rgba(0,0,0,0.55)]">
                            <Menu.Item asChild>
                              <a href={`/api/social/${p.id}/connect`} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover data-[highlighted]:text-st-text">
                                <ArrowsClockwise size={15} weight="bold" className="text-st-text-3" />
                                Reconnect
                              </a>
                            </Menu.Item>
                            <Menu.Item onSelect={() => onDisconnect(a)} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-danger outline-none data-[highlighted]:bg-st-danger/10">
                              <SignOut size={15} weight="fill" />
                              Disconnect
                            </Menu.Item>
                          </Menu.Content>
                        </Menu.Portal>
                      </Menu.Root>
                    </li>
                  ))}
                </ul>
              ) : null}

              {available ? (
                <a href={`/api/social/${p.id}/connect`} className={`${accounts.length ? btnGhost : btnSecondary} mt-auto h-9 text-[13px]`}>
                  <Plus size={14} weight="bold" />
                  {accounts.length ? (p.id === "facebook" ? "Add Pages" : "Add account") : "Connect"}
                </a>
              ) : (
                <span className="mt-auto flex h-9 items-center justify-center rounded-xl border border-dashed border-st-line text-[13px] text-st-text-3">Coming soon</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ── Calendar ─────────────────────────────────────────────────────────── */

function PostChip({ post, onOpen }: { post: SchedulePost; onOpen: (id: string) => void }) {
  const platforms = [...new Set(post.targets.map((t) => t.platform))];
  const bad = post.status === "failed";
  const done = post.status === "published";
  return (
    <button
      type="button"
      onClick={() => onOpen(post.id)}
      title={`${timeOf(post.scheduledAt)} · ${post.title}`}
      className={`flex w-full min-w-0 flex-col gap-0.5 rounded-md border px-1.5 py-1 text-left transition-colors ${focus} ${
        bad ? "border-st-danger/30 bg-st-danger/10" : done ? "border-st-line bg-st-hover" : "border-st-gold/25 bg-st-gold-soft hover:border-st-gold/45"
      } ${post.status === "cancelled" ? "opacity-55" : ""}`}
    >
      <span className="flex items-center gap-1.5">
        <span className={`font-mono text-[11px] tabular-nums ${bad ? "text-st-danger" : "text-st-text-2"}`}>{timeOf(post.scheduledAt).replace(" ", "").toLowerCase()}</span>
        <span className="ml-auto flex flex-none gap-0.5">
          {platforms.slice(0, 3).map((p) => (
            <PlatformIcon key={p} platform={p} size={11} />
          ))}
        </span>
      </span>
      <span className={`truncate text-[12px] leading-tight ${post.status === "cancelled" ? "line-through" : ""} ${done ? "text-st-text-2" : "text-st-text"}`}>{post.title}</span>
    </button>
  );
}

function MonthGrid({ month, byDay, onOpen, onAdd }: { month: Date; byDay: Map<string, SchedulePost[]>; onOpen: (id: string) => void; onAdd: (d: Date) => void }) {
  const lead = (month.getDay() + 6) % 7; // Monday first
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - lead);
  const weeks = Math.ceil((lead + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[680px]">
        <div className="grid grid-cols-7 border-b border-st-line">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-3 py-2 text-[12px] text-st-text-3">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const inMonth = d.getMonth() === month.getMonth();
            const isToday = d.getTime() === today.getTime();
            const past = d < today;
            const posts = byDay.get(dayKey(d)) ?? [];
            return (
              <div
                key={i}
                className={`group relative flex min-h-[124px] flex-col gap-1 border-b border-r border-st-line p-1.5 [&:nth-child(7n)]:border-r-0 ${inMonth ? "" : "bg-st-surface/40"} ${i >= days.length - 7 ? "border-b-0" : ""}`}
              >
                <div className="flex h-6 items-center justify-between pl-1">
                  <span
                    className={`grid h-6 min-w-6 place-items-center rounded-full px-1 font-mono text-[12px] tabular-nums ${
                      isToday ? "bg-st-gold font-semibold text-st-ink" : inMonth ? "text-st-text-2" : "text-st-text-3/60"
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  {!past ? (
                    <button
                      type="button"
                      aria-label={`Schedule on ${d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`}
                      onClick={() => onAdd(d)}
                      className={`grid size-6 place-items-center rounded-md text-st-text-3 opacity-0 transition-opacity hover:bg-st-hover hover:text-st-text focus-visible:opacity-100 group-hover:opacity-100 ${focus}`}
                    >
                      <Plus size={13} weight="bold" />
                    </button>
                  ) : null}
                </div>
                {posts.slice(0, 2).map((p) => (
                  <PostChip key={p.id} post={p} onOpen={onOpen} />
                ))}
                {posts.length > 2 ? <span className="px-1.5 text-[11.5px] text-st-text-3">+{posts.length - 2} more</span> : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PostRow({ post, onOpen }: { post: SchedulePost; onOpen: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(post.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-st-hover ${focus}`}>
      <span className="flex w-14 flex-none flex-col">
        <span className="font-mono text-[12.5px] tabular-nums text-st-text">{timeOf(post.scheduledAt)}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[13.5px]">{post.title}</span>
        <span className="flex items-center gap-1.5">
          {[...new Set(post.targets.map((t) => t.platform))].map((p) => (
            <PlatformIcon key={p} platform={p} size={13} />
          ))}
        </span>
      </span>
      <StatusBadge status={post.status} />
    </button>
  );
}

function PostList({ posts, onOpen, onAdd }: { posts: SchedulePost[]; onOpen: (id: string) => void; onAdd: () => void }) {
  if (!posts.length) {
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
        <CalendarBlank size={36} weight="fill" className="text-st-text-3" />
        <p className="text-[14px] text-st-text-2">No posts yet.</p>
        <button type="button" onClick={onAdd} className={btnSecondary}>
          <CalendarPlus size={16} weight="fill" />
          Schedule a video
        </button>
      </div>
    );
  }
  const groups: { day: string; posts: SchedulePost[] }[] = [];
  for (const p of [...posts].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))) {
    const day = dateOf(p.scheduledAt);
    const g = groups.at(-1);
    if (g?.day === day) g.posts.push(p);
    else groups.push({ day, posts: [p] });
  }
  return (
    <div className="flex flex-col gap-4 p-3 sm:p-4">
      {groups.map((g) => (
        <div key={g.day} className="flex flex-col gap-0.5">
          <h3 className="px-3 pb-1 text-[12.5px] text-st-text-3">{g.day}</h3>
          {g.posts.map((p) => (
            <PostRow key={p.id} post={p} onOpen={onOpen} />
          ))}
        </div>
      ))}
    </div>
  );
}

function SideList({ title, empty, posts, onOpen }: { title: string; empty: string; posts: SchedulePost[]; onOpen: (id: string) => void }) {
  return (
    <section className={`${block} flex flex-col`}>
      <h2 className="border-b border-st-line px-4 py-3 text-[14px] font-semibold">{title}</h2>
      {posts.length ? (
        <div className="flex flex-col p-1.5">
          {posts.map((p) => (
            <button key={p.id} type="button" onClick={() => onOpen(p.id)} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-st-hover ${focus}`}>
              <span className="flex w-12 flex-none flex-col leading-tight">
                <span className="text-[11.5px] text-st-text-3">{new Date(p.scheduledAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                <span className="font-mono text-[12px] tabular-nums">{timeOf(p.scheduledAt).replace(" ", "").toLowerCase()}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-[13px]">{p.title}</span>
                <span className="flex items-center gap-1.5">
                  {[...new Set(p.targets.map((t) => t.platform))].map((pl) => (
                    <PlatformIcon key={pl} platform={pl} size={12} />
                  ))}
                </span>
              </span>
              {p.status === "failed" || p.status === "partially_published" ? <WarningCircle size={16} weight="fill" className="flex-none text-st-danger" /> : null}
            </button>
          ))}
        </div>
      ) : (
        <p className="px-4 py-6 text-[13px] text-st-text-3">{empty}</p>
      )}
    </section>
  );
}

/* ── Post detail ──────────────────────────────────────────────────────── */

function PostDialog({
  post,
  video,
  busy,
  onClose,
  onRetry,
  onCancel,
}: {
  post: SchedulePost | null;
  video: ScheduleData["videos"][number] | null;
  busy: boolean;
  onClose: () => void;
  onRetry: (targetId: string) => void;
  onCancel: (post: SchedulePost) => void;
}) {
  const open = post !== null;
  const cancellable = post?.targets.some((t) => ["pending", "queued", "scheduled", "failed"].includes(t.status)) ?? false;
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content className="st-pop studio-root fixed left-1/2 top-1/2 z-50 flex max-h-[88dvh] w-[min(94vw,720px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
          {post ? (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-st-line px-5 py-4">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Dialog.Title className="truncate text-[17px] font-semibold">{post.title}</Dialog.Title>
                  <Dialog.Description className="text-[13px] text-st-text-2">
                    {new Date(post.scheduledAt).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })}
                  </Dialog.Description>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={post.status} />
                  <Dialog.Close asChild>
                    <button type="button" aria-label="Close" className={cn(btnGhost, `size-9 px-0`)}>
                      <X size={16} weight="bold" />
                    </button>
                  </Dialog.Close>
                </div>
              </div>
              <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 sm:grid-cols-[180px_minmax(0,1fr)]">
                <div className="mx-auto aspect-[9/16] w-[160px] overflow-hidden rounded-xl border border-st-line bg-black sm:w-full">
                  {video ? <video src={`${video.src}#t=0.1`} controls playsInline preload="metadata" className="size-full object-cover" /> : <div className="grid size-full place-items-center text-[12px] text-st-text-3">Video removed</div>}
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                  <h3 className="text-[13px] text-st-text-3">Channels</h3>
                  <ul className="flex flex-col gap-2">
                    {post.targets.map((t) => (
                      <li key={t.id} className="flex flex-col gap-2 rounded-xl border border-st-line bg-st-hover/60 p-3">
                        <div className="flex items-center gap-2.5">
                          <PlatformIcon platform={t.platform} size={18} />
                          <span className="min-w-0 flex-1 truncate text-[13.5px]">
                            {platformOf(t.platform)?.label}
                            {t.accountName ? <span className="text-st-text-3"> · {t.accountName}</span> : null}
                          </span>
                          <StatusBadge status={t.status} />
                        </div>
                        {t.errorMessage ? <p className="text-[12.5px] leading-relaxed text-st-danger">{t.errorMessage}</p> : null}
                        {t.externalUrl || t.status === "failed" ? (
                          <div className="flex gap-2">
                            {t.externalUrl ? (
                              <a href={t.externalUrl} target="_blank" rel="noopener noreferrer" className={cn(btnGhost, `h-8 px-2.5 text-[12.5px]`)}>
                                View post
                                <ArrowSquareOut size={13} weight="bold" />
                              </a>
                            ) : null}
                            {t.status === "failed" ? (
                              <button type="button" disabled={busy} onClick={() => onRetry(t.id)} className={cn(btnSecondary, `h-8 px-3 text-[12.5px]`)}>
                                <ArrowsClockwise size={13} weight="bold" />
                                Retry
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {post.description ? (
                    <>
                      <h3 className="mt-2 text-[13px] text-st-text-3">Description</h3>
                      <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-st-text-2">{post.description}</p>
                    </>
                  ) : null}
                </div>
              </div>
              {cancellable ? (
                <div className="flex justify-between gap-2 border-t border-st-line px-5 py-3">
                  {video ? (
                    <Link href={`/library/${video.id}`} className={cn(btnGhost, `h-9 text-[13px]`)}>
                      Open in library
                    </Link>
                  ) : (
                    <span />
                  )}
                  <button type="button" disabled={busy} onClick={() => onCancel(post)} className={cn(btnGhost, `h-9 text-[13px] text-st-danger hover:bg-st-danger/10 hover:text-st-danger`)}>
                    <Prohibit size={15} weight="bold" />
                    Cancel post
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

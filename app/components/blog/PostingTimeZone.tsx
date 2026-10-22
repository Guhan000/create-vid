"use client";

import { Select } from "../ui/Input";
import { AUDIENCE_ZONES, DAYS, POSTING_PLATFORMS, type DayId } from "@/lib/content/posting-times";
import { ArrowRight } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

// "Post in your audience's time zone" converter for the best-time-to-post post.
// Turns each platform's start slot (audience local time) into the reader's own
// clock for the coming week, using real dates so daylight saving is handled.

const WEEKDAY_INDEX: Record<DayId, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

/** Minutes the zone is ahead of UTC at this instant. */
function offsetMinutes(at: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** The instant when the wall clock in `zone` reads this date and hour. */
function wallTime(year: number, month: number, day: number, hour: number, zone: string): Date {
  const guess = Date.UTC(year, month, day, hour);
  let t = guess - offsetMinutes(new Date(guess), zone) * 60_000;
  const settled = guess - offsetMinutes(new Date(t), zone) * 60_000;
  if (settled !== t) t = settled;
  return new Date(t);
}

/** The next date (from today, in `zone`) that falls on this weekday. */
function nextWeekday(day: DayId, zone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const today = Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")));
  const todayIndex = new Date(today).getUTCDay();
  const ahead = (WEEKDAY_INDEX[day] - todayIndex + 7) % 7;
  const target = new Date(today + ahead * 86_400_000);
  return { year: target.getUTCFullYear(), month: target.getUTCMonth(), day: target.getUTCDate() };
}

function format(at: Date, zone: string, withDay: boolean): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: withDay ? "short" : undefined, hour: "numeric", minute: "2-digit" }).format(at);
}

function windowIn(day: DayId, from: number, to: number, audience: string, viewer: string): string {
  const date = nextWeekday(day, audience);
  const start = wallTime(date.year, date.month, date.day, from, audience);
  const end = wallTime(date.year, date.month, date.day, to, audience);
  const sameDay =
    new Intl.DateTimeFormat("en-US", { timeZone: viewer, weekday: "short" }).format(start) ===
    new Intl.DateTimeFormat("en-US", { timeZone: viewer, weekday: "short" }).format(end);
  return `${format(start, viewer, true)} – ${format(end, viewer, !sameDay)}`;
}

/** "India Standard Time" rather than a raw (sometimes legacy) id like Asia/Calcutta. */
function zoneName(zone: string): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "long" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
  return name ?? zone.replace(/_/g, " ");
}

function hourLabel(h: number): string {
  if (h === 12) return "12 p.m.";
  return h > 12 ? `${h - 12} p.m.` : `${h} a.m.`;
}

const noSubscribe = (): (() => void) => () => {};
const deviceZone = (): string | null => Intl.DateTimeFormat().resolvedOptions().timeZone || null;
const serverZone = (): string | null => null;

export function TimeZoneShift(): React.ReactElement {
  const [audience, setAudience] = useState("America/New_York");
  const [chosen, setViewer] = useState<string | null>(null);
  // The reader's zone is only known in the browser; the prerendered HTML waits for it.
  const detected = useSyncExternalStore(noSubscribe, deviceZone, serverZone);
  const viewer = chosen ?? detected;

  const yours = viewer ?? "UTC";
  const options = [...(detected && !AUDIENCE_ZONES.some((z) => z.id === detected) ? [{ id: detected, label: `Your device (${zoneName(detected)})` }] : []), ...AUDIENCE_ZONES];

  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-surface">
        <div className="grid grid-cols-1 gap-4 border-b border-cv-border p-5 sm:grid-cols-2 sm:p-6">
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">Most of my viewers are in</span>
            <Select value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCE_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-label font-medium text-cv-text-primary">I&apos;m in</span>
            <Select value={yours} onChange={(e) => setViewer(e.target.value)}>
              {viewer ? null : <option value="UTC">Detecting your time zone…</option>}
              {options.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.id === detected ? `${z.label} · detected` : z.label}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <div className="divide-y divide-cv-border">
          {POSTING_PLATFORMS.map((p) => {
            const dayName = DAYS.find((d) => d.id === p.start.day)?.name ?? "";
            return (
              <div key={p.id} className="grid grid-cols-1 items-center gap-2 px-5 py-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-4 sm:px-6">
                <span className="text-body font-semibold text-cv-text-primary">{p.name}</span>
                <span className="text-caption text-cv-text-secondary">
                  {dayName}, {hourLabel(p.start.from)} to {hourLabel(p.start.to)} for them
                </span>
                <ArrowRight className="hidden size-4 text-cv-text-tertiary sm:block" aria-hidden />
                <span className="font-mono text-label font-semibold text-cv-accent" aria-live="polite">
                  {viewer ? windowIn(p.start.day, p.start.from, p.start.to, audience, yours) : "…"}
                  <span className="sr-only"> in your time</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        The start slots from the table above, moved to your clock for the coming week, daylight saving included. If a slot lands in the middle of your night, schedule the post instead of staying up for it.
      </figcaption>
    </figure>
  );
}

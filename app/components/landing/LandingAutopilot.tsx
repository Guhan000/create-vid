import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { cn } from "@/lib/utils";
import { ArrowRight, CalendarClock, Check } from "lucide-react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const TODAY = 3;

type Channel = "youtube" | "tiktok" | "instagram" | "facebook" | "threads";

const channelDot: Record<Channel, string> = {
  youtube: "bg-cv-channel-youtube",
  tiktok: "bg-cv-channel-tiktok",
  instagram: "bg-cv-channel-instagram",
  facebook: "bg-cv-channel-facebook",
  threads: "bg-cv-text-primary",
};

// [day, channel, time, title] - chips pop in one after another, then loop.
const events: Array<[number, Channel, string, string]> = [
  [0, "youtube", "9:00", "Ocean glow"],
  [0, "threads", "20:00", "Moon myths"],
  [1, "tiktok", "18:00", "3 brain habits"],
  [1, "youtube", "12:30", "Europa find"],
  [2, "instagram", "17:00", "$12 gadget"],
  [2, "facebook", "13:00", "Tiny homes"],
  [3, "youtube", "18:00", "Sleep science"],
  [4, "tiktok", "11:00", "Coffee works"],
  [4, "instagram", "19:30", "Car-free city"],
  [5, "youtube", "10:00", "AI tools"],
  [5, "facebook", "15:00", "Old recipes"],
  [6, "tiktok", "16:00", "Math trick"],
  [6, "threads", "19:00", "Deep sea"],
];

// Same five as the pricing card and CREATVID.publishTo; all live.
const channels: Array<{ id: Channel; label: string }> = [
  { id: "youtube", label: "YouTube" },
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "threads", label: "Threads" },
];

function WeekCalendar(): React.ReactElement {
  return (
    <div
      className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-elevated shadow-xl"
      aria-hidden
    >
      <div className="flex items-center justify-between border-b border-cv-border bg-cv-bg-deep px-4 py-3">
        <div className="flex items-center gap-2 text-label font-semibold text-cv-text-primary">
          <CalendarClock className="h-4 w-4 text-cv-text-secondary" />
          This week
        </div>
        <div className="flex items-center gap-3">
          {channels.map((c) => (
            <span key={c.id} className="flex items-center gap-1.5 text-caption text-cv-text-secondary">
              <span className={cn("size-2 rounded-full", channelDot[c.id])} />
              <span className="hidden sm:inline">{c.label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7">
        {DAYS.map((d, day) => (
          <div
            key={d}
            className={cn(
              "flex min-h-[220px] flex-col gap-1.5 border-r border-cv-border p-1.5 last:border-r-0 sm:min-h-[260px] sm:p-2",
              day === TODAY && "bg-cv-accent-wash",
            )}
          >
            <div className="mb-1 flex flex-col items-center gap-1 pt-1">
              <span className={cn("font-mono text-caption", day === TODAY ? "text-cv-text-secondary" : "text-cv-text-tertiary")}>{d}</span>
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full font-mono text-label font-semibold",
                  day === TODAY ? "bg-cv-accent text-cv-accent-ink" : "text-cv-text-primary",
                )}
              >
                {13 + day}
              </span>
            </div>
            {events.map(([eDay, ch, time, title], i) =>
              eDay === day ? (
                <div
                  key={`${title}-${i}`}
                  className="animate-cv-chip-cycle rounded-sm border border-cv-border bg-cv-bg-card px-1.5 py-1.5"
                  style={{ animationDelay: `${i * 0.45}s` }}
                >
                  <div className="flex items-center gap-1">
                    <span className={cn("size-1.5 flex-none rounded-full", channelDot[ch])} />
                    <span className="font-mono text-caption text-cv-text-tertiary">{time}</span>
                  </div>
                  <div className="mt-0.5 hidden truncate text-caption font-semibold text-cv-text-primary sm:block">
                    {title}
                  </div>
                </div>
              ) : null,
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LandingAutopilot(): React.ReactElement {
  return (
    <section
      id="schedule"
      className="mx-auto max-w-page scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="schedule-heading"
    >
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
        <Reveal>
          <h2
            id="schedule-heading"
            className="font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Batch on Sunday. Post all week.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-cv-text-secondary">
            Drop finished videos onto the calendar and CreatVid publishes them
            at the time you pick - no reminders needed.
          </p>
          <ul className="mt-6 flex flex-col gap-3">
            {[
              "One calendar for every channel you run",
              "Titles, descriptions and post time per video",
              "Publishing history with status for every post",
            ].map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-sm text-cv-text-primary">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cv-accent" aria-hidden />
                {b}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            {channels.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-2 rounded-full border border-cv-border bg-cv-bg-elevated px-3 py-1.5 text-caption font-semibold text-cv-text-primary"
              >
                <span className={cn("size-2 rounded-full", channelDot[c.id])} aria-hidden />
                {c.label}
                <span className="font-mono font-medium text-cv-success">live</span>
              </span>
            ))}
          </div>
          <div className="mt-8">
            <LoginButton className="h-auto w-auto gap-1.5 rounded-md border border-cv-border-strong bg-cv-bg-elevated px-[22px] py-3 text-sm font-semibold text-cv-text-primary hover:bg-cv-bg-card sm:w-auto md:w-auto dark:border-cv-border-strong dark:hover:bg-cv-bg-card">
              Plan your week
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </LoginButton>
          </div>
        </Reveal>

        <Reveal delay={0.12} className="relative">
          <WeekCalendar />
          {/* floating "posted" toast */}
          <div className="animate-cv-float absolute -bottom-5 -right-1 hidden items-center gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-card px-4 py-3 shadow-lg sm:flex lg:-right-5">
            <span className="flex size-6 items-center justify-center rounded-full bg-cv-success/15 text-cv-success">
              <Check className="h-3.5 w-3.5" aria-hidden />
            </span>
            <div>
              <div className="text-label font-semibold text-cv-text-primary">Posted to YouTube</div>
              <div className="font-mono text-caption text-cv-text-tertiary">Thu 18:00 · Sleep science</div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Field, fieldDescribedBy } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import { CREATVID } from "@/lib/content/competitors";
import {
  EXAMPLE,
  RETENTION_PLATFORMS,
  RETENTION_PLATFORM_BY_ID,
  SEGMENT_FIXES,
  SHORT_EXAMPLE,
  areaUnderCurve,
  checkpointsFor,
  diagnose,
  formatDuration,
  formatPct,
  parseDuration,
  percentViewed,
  segmentsFor,
  stayedShare,
  SHORTS_EXCLUDED_FROM_HOURS,
  viewsForYpp,
  watchHours,
  type Checkpoint,
  type RetentionPlatformId,
} from "@/lib/content/retention";
import { cn } from "@/lib/utils";
import { useState } from "react";

type Tab = "viewed" | "drop";

const MIN_DROP_LENGTH = 5;

const num = (n: number): string => Math.round(n).toLocaleString("en-US");
const pctInput = (s: string): number | null => {
  const t = s.trim().replace(/%$/, "");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= 0 && v <= 300 ? v : null;
};
const intInput = (s: string): number => Number(s.replace(/[^\d]/g, "")) || 0;
const date = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  optional,
  placeholder,
  mono = true,
  inputMode = "decimal",
}: {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  optional?: boolean;
  placeholder?: string;
  mono?: boolean;
  inputMode?: "decimal" | "numeric" | "text";
}): React.ReactElement {
  return (
    <Field id={id} label={label} hint={hint} error={error} optional={optional}>
      <Input
        id={id}
        inputMode={inputMode}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldDescribedBy(id, { hint, error })}
        className={cn(mono && "font-mono tabular-nums")}
      />
    </Field>
  );
}

/** The entered points as a line, with the leak segment highlighted. */
function CurveChart({
  length,
  checkpoints,
  values,
  leakIndex,
}: {
  length: number;
  checkpoints: Checkpoint[];
  values: number[];
  leakIndex: number | null;
}): React.ReactElement {
  const W = 320;
  const H = 140;
  const top = Math.max(100, ...values);
  const x = (t: number): number => (t / length) * W;
  const y = (v: number): number => H - (v / top) * H;
  const pts: [number, number][] = [
    [0, 100],
    ...checkpoints.map((c, i) => [c.at, values[i]] as [number, number]),
  ];
  const d = pts
    .map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`-6 -8 ${W + 12} ${H + 16}`}
        className="h-auto w-full"
        role="img"
        aria-label="Your retention line from the points you entered. Dashed lines at 100% and 50%."
      >
        {[100, 50].map((g) => (
          <line
            key={g}
            x1={0}
            x2={W}
            y1={y(g)}
            y2={y(g)}
            className="stroke-cv-border"
            strokeDasharray="3 4"
          />
        ))}
        <path d={`${d} L${W},${H} L0,${H} Z`} className="fill-cv-accent/10" />
        <path
          d={d}
          fill="none"
          className="stroke-cv-accent"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {leakIndex !== null ? (
          <line
            x1={x(pts[leakIndex][0])}
            y1={y(pts[leakIndex][1])}
            x2={x(pts[leakIndex + 1][0])}
            y2={y(pts[leakIndex + 1][1])}
            className="stroke-cv-warning"
            strokeWidth={4}
            strokeLinecap="round"
          />
        ) : null}
        {pts.map(([t, v], i) => (
          <circle
            key={i}
            cx={x(t)}
            cy={y(v)}
            r={3}
            className="fill-cv-bg-deep stroke-cv-text-primary"
            strokeWidth={1.5}
          />
        ))}
      </svg>
      <figcaption className="flex justify-between font-mono text-caption text-cv-text-tertiary">
        <span>0:00 · 100%</span>
        <span>dashed: 50%</span>
        <span>{formatDuration(length)}</span>
      </figcaption>
    </figure>
  );
}

export function RetentionCalculator(): React.ReactElement {
  const [tab, setTab] = useState<Tab>("viewed");
  const [platform, setPlatform] = useState<RetentionPlatformId>(
    EXAMPLE.platform,
  );
  const [lengthRaw, setLengthRaw] = useState(formatDuration(EXAMPLE.length));
  const [avgRaw, setAvgRaw] = useState(formatDuration(EXAMPLE.avg));
  const [firstRaw, setFirstRaw] = useState(String(EXAMPLE.curve[0]));
  const [finishRaw, setFinishRaw] = useState("");
  const [viewsRaw, setViewsRaw] = useState(num(EXAMPLE.views));
  const [curveRaw, setCurveRaw] = useState<string[]>(EXAMPLE.curve.map(String));

  const p = RETENTION_PLATFORM_BY_ID[platform];
  const length = parseDuration(lengthRaw);
  const avg = parseDuration(avgRaw);
  const lengthOk = length !== null && length >= 1;
  const avgOk = avg !== null;
  const apv = lengthOk && avgOk ? percentViewed(avg, length) : null;
  // A share of views can't pass 100%; only points on a replayed Short's graph can.
  const share = (raw: string): number | null => {
    const v = pctInput(raw);
    return v !== null && v <= 100 ? v : null;
  };
  const first = p.first ? share(firstRaw) : null;
  const finish = p.finish ? share(finishRaw) : null;
  const views = intInput(viewsRaw);

  function switchPlatform(id: RetentionPlatformId): void {
    const wasLong = platform === "youtube";
    const isLong = id === "youtube";
    setPlatform(id);
    // A 45-second Short with an 8-minute example makes no sense: swap the example when the format changes.
    if (
      wasLong !== isLong &&
      lengthRaw ===
        formatDuration(wasLong ? EXAMPLE.length : SHORT_EXAMPLE.length)
    ) {
      const ex = isLong ? EXAMPLE : SHORT_EXAMPLE;
      setLengthRaw(formatDuration(ex.length));
      setAvgRaw(formatDuration(ex.avg));
      setCurveRaw(ex.curve.map(String));
    }
    // Each app's first-seconds number means something different (Intro, Stayed to watch, Skip rate): start it from the example again.
    const stay = (isLong ? EXAMPLE : SHORT_EXAMPLE).curve[0];
    const next = RETENTION_PLATFORM_BY_ID[id].first;
    setFirstRaw(next ? String(next.kind === "skip" ? 100 - stay : stay) : "");
    setFinishRaw("");
  }

  // Under 5 seconds the quarter marks would land before the opening check.
  const dropLengthOk = lengthOk && length >= MIN_DROP_LENGTH;
  const checkpoints = dropLengthOk
    ? checkpointsFor(length, p.openingCheck)
    : [];
  const curve = curveRaw.map(pctInput);
  const curveOk = dropLengthOk && curve.every((v) => v !== null);
  const values = curveOk ? (curve as number[]) : [];
  const segments = curveOk ? segmentsFor(length, checkpoints, values) : [];
  const verdict = curveOk ? diagnose(segments) : null;
  const area = curveOk ? areaUnderCurve(length, checkpoints, values) : null;
  const leakIndex = verdict?.leak ? segments.indexOf(verdict.leak) : null;

  return (
    <div className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface">
      <div className="flex flex-col gap-4 border-b border-cv-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <SegmentedControl<Tab>
          aria-label="Calculator"
          value={tab}
          onChange={setTab}
          options={[
            { value: "viewed", label: "% viewed" },
            { value: "drop", label: "Find the drop" },
          ]}
        />
        <SegmentedControl<RetentionPlatformId>
          aria-label="Platform"
          size="sm"
          value={platform}
          onChange={switchPlatform}
          options={RETENTION_PLATFORMS.map((x) => ({
            value: x.id,
            label: x.short,
          }))}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Inputs */}
        <section
          aria-label="Your video"
          className="flex min-w-0 flex-col gap-6 p-5 sm:p-8"
        >
          <div className="flex flex-col gap-2 rounded-md border border-cv-border bg-cv-bg-deep p-4">
            <span className="flex flex-wrap items-center gap-1.5">
              {p.where.map((step, i) => (
                <span key={step} className="flex items-center gap-1.5">
                  {i ? (
                    <span className="text-cv-text-tertiary" aria-hidden>
                      ›
                    </span>
                  ) : null}
                  <span className="rounded-sm border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption text-cv-text-primary">
                    {step}
                  </span>
                </span>
              ))}
            </span>
            <p className="text-caption leading-relaxed text-cv-text-secondary">
              {tab === "viewed"
                ? `${p.name} calls it ${p.watchLabel.toLowerCase()}: ${p.watchDefinition.charAt(0).toLowerCase()}${p.watchDefinition.slice(1)}`
                : `Hover or tap the retention graph${p.graph ? ` (${p.short} calls it ${p.graph})` : ""} at each time below and type the percentage still watching.`}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <TextField
              id="rc-length"
              label="Video length"
              value={lengthRaw}
              onChange={setLengthRaw}
              placeholder="8:20"
              inputMode="text"
              hint="Minutes:seconds, like 8:20 or 0:45."
              error={
                lengthRaw.trim() && !lengthOk
                  ? "Type it as 8:20, 1:02:03 or 45."
                  : undefined
              }
            />
            {tab === "viewed" ? (
              <TextField
                id="rc-avg"
                label={p.watchLabel}
                value={avgRaw}
                onChange={setAvgRaw}
                placeholder="3:05"
                inputMode="text"
                hint="Same format as the length."
                error={
                  avgRaw.trim() && !avgOk ? "Type it as 3:05 or 31." : undefined
                }
              />
            ) : null}
          </div>

          {tab === "viewed" ? (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {p.first ? (
                  <TextField
                    id="rc-first"
                    label={`${p.first.label} %`}
                    optional
                    value={firstRaw}
                    onChange={setFirstRaw}
                    placeholder={p.first.kind === "skip" ? "35" : "70"}
                    hint={p.first.definition}
                  />
                ) : null}
                {p.finish ? (
                  <TextField
                    id="rc-finish"
                    label={`${p.finish.label} %`}
                    optional
                    value={finishRaw}
                    onChange={setFinishRaw}
                    placeholder="20"
                    hint={p.finish.definition}
                  />
                ) : null}
                {p.countsForWatchHours ? (
                  <TextField
                    id="rc-views"
                    label="Views"
                    optional
                    value={viewsRaw}
                    onChange={setViewsRaw}
                    inputMode="numeric"
                    placeholder="12,000"
                    hint="To work out the watch hours this video earned."
                  />
                ) : null}
              </div>
            </>
          ) : (
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-2 text-label font-medium text-cv-text-primary">
                % still watching at
              </legend>
              {dropLengthOk ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                  {checkpoints.map((c, i) => (
                    <TextField
                      key={c.segment}
                      id={`rc-c${i}`}
                      label={c.label}
                      value={curveRaw[i]}
                      onChange={(v) =>
                        setCurveRaw((r) => r.map((x, j) => (j === i ? v : x)))
                      }
                      placeholder="%"
                      error={
                        curveRaw[i].trim() && curve[i] === null
                          ? "0–300"
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="text-caption text-cv-text-tertiary">
                  Enter a video length of at least {MIN_DROP_LENGTH} seconds
                  first.
                </p>
              )}
              <p className="text-caption text-cv-text-tertiary">
                The line starts at 100% at 0:00. The first point is the opening
                check at{" "}
                {checkpoints[0]?.label ?? formatDuration(p.openingCheck)}
                {checkpoints[0] && checkpoints[0].at === 30
                  ? ", YouTube's Intro"
                  : checkpoints[0] && checkpoints[0].at === 3
                    ? ", where Instagram counts skips"
                    : ""}
                .
              </p>
            </fieldset>
          )}
        </section>

        {/* Result */}
        <section
          aria-label="Result"
          aria-live="polite"
          className="flex min-w-0 flex-col gap-6 border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0"
        >
          {tab === "viewed" ? (
            <>
              <div>
                <p className="text-label text-cv-text-secondary">
                  Average percentage viewed
                </p>
                <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">
                  {formatPct(apv)}
                </p>
                <p className="mt-3 text-body text-cv-text-secondary">
                  {apv === null ? (
                    "Enter the length and the average watch time."
                  ) : apv > 100 ? (
                    <>
                      The average is longer than the video, so viewers watched
                      parts of it more than once: about{" "}
                      <span className="font-mono tabular-nums text-cv-text-primary">
                        {(apv / 100).toFixed(1)}×
                      </span>{" "}
                      its length per view.
                    </>
                  ) : (
                    <>
                      The average viewer watched{" "}
                      <span className="font-mono tabular-nums text-cv-text-primary">
                        {formatDuration(avg!)}
                      </span>{" "}
                      of{" "}
                      <span className="font-mono tabular-nums text-cv-text-primary">
                        {formatDuration(length!)}
                      </span>{" "}
                      and left with{" "}
                      <span className="font-mono tabular-nums text-cv-text-primary">
                        {formatDuration(length! - avg!)}
                      </span>{" "}
                      to go.
                    </>
                  )}
                </p>
                {apv !== null ? (
                  <div
                    className="relative mt-5 h-2 rounded-full bg-cv-bg-elevated"
                    aria-hidden
                  >
                    <span
                      className="absolute inset-y-0 left-0 rounded-full bg-cv-accent transition-[width] duration-base ease-cv"
                      style={{ width: `${Math.min(100, apv)}%` }}
                    />
                  </div>
                ) : null}
              </div>

              <ul className="flex flex-col divide-y divide-cv-border border-y border-dashed border-cv-border-strong">
                {p.first && first !== null ? (
                  <li className="flex items-baseline justify-between gap-4 py-3">
                    <span className="text-body text-cv-text-secondary">
                      Stayed past the {p.first.window}
                    </span>
                    <span className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">
                      {formatPct(stayedShare(p.first, first))}
                    </span>
                  </li>
                ) : null}
                {p.finish && finish !== null ? (
                  <li className="flex items-baseline justify-between gap-4 py-3">
                    <span className="text-body text-cv-text-secondary">
                      Watched to the end
                    </span>
                    <span className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">
                      {formatPct(finish)}
                    </span>
                  </li>
                ) : null}
                {p.countsForWatchHours && views > 0 && avgOk && avg > 0 ? (
                  <>
                    <li className="flex items-baseline justify-between gap-4 py-3">
                      <span className="text-body text-cv-text-secondary">
                        Watch hours from {num(views)} views
                      </span>
                      <span className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">
                        {num(watchHours(views, avg))}
                      </span>
                    </li>
                    {viewsForYpp(avg).map((r) => (
                      <li
                        key={r.hours}
                        className="flex items-baseline justify-between gap-4 py-3"
                      >
                        <span className="text-body text-cv-text-secondary">
                          Views at this duration for {num(r.hours)} hours
                          {r.from ? (
                            <span className="text-cv-text-tertiary">
                              {" "}
                              (new applicants from {date(r.from)})
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">
                          {num(r.views)}
                        </span>
                      </li>
                    ))}
                  </>
                ) : null}
                {platform === "shorts" && SHORTS_EXCLUDED_FROM_HOURS ? (
                  <li className="py-3 text-caption leading-relaxed text-cv-text-tertiary">
                    Shorts watch time doesn&apos;t count toward the Partner
                    Program&apos;s watch-hour bar; Shorts views have their own.
                  </li>
                ) : null}
              </ul>

              <p className="text-caption leading-relaxed text-cv-text-tertiary">
                {platform === "youtube" || platform === "shorts"
                  ? "YouTube works this out from engaged views, so it can differ a little from total watch time divided by the public view count. "
                  : ""}
                No app publishes a good or bad number. Compare this with your
                own videos of a similar length.
              </p>
            </>
          ) : (
            <>
              {curveOk ? (
                <>
                  <CurveChart
                    length={length!}
                    checkpoints={checkpoints}
                    values={values}
                    leakIndex={leakIndex}
                  />
                  <div className="grid grid-cols-2 gap-4 border-y border-dashed border-cv-border-strong py-4">
                    <div>
                      <p className="text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                        Kept past {checkpoints[0].label}
                      </p>
                      <p className="mt-1 font-mono text-title font-semibold tabular-nums text-cv-text-primary">
                        {formatPct(values[0])}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                        ≈ % viewed from these points
                      </p>
                      <p className="mt-1 font-mono text-title font-semibold tabular-nums text-cv-text-primary">
                        {formatPct(area)}
                      </p>
                    </div>
                  </div>
                  {verdict?.leak ? (
                    <div className="rounded-md border border-cv-border bg-cv-bg-surface p-4">
                      <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-warning">
                        Biggest leak after the opening ·{" "}
                        {formatDuration(verdict.leak.from)}–
                        {formatDuration(verdict.leak.to)}
                      </p>
                      <p className="mt-2 text-body text-cv-text-primary">
                        {SEGMENT_FIXES[verdict.leak.segment].name}: lost{" "}
                        {Math.round(verdict.leak.lost)} points, about{" "}
                        {Math.round(verdict.leak.excess)} more than a smooth
                        taper would.
                      </p>
                      <p className="mt-1 text-body text-cv-text-secondary">
                        {SEGMENT_FIXES[verdict.leak.segment].means}
                      </p>
                      <p className="mt-2 text-body text-cv-text-primary">
                        <span className="font-semibold">Try: </span>
                        {SEGMENT_FIXES[verdict.leak.segment].fix}
                      </p>
                    </div>
                  ) : (
                    <p className="text-body text-cv-text-secondary">
                      No single leak after {checkpoints[0].label}: the line
                      tapers smoothly, the way most videos do. To raise it,
                      tighten the whole script and compare the slope with your
                      other videos of the same length.
                    </p>
                  )}
                  <ul className="flex flex-col gap-2 text-body text-cv-text-secondary">
                    <li>
                      <span className="font-semibold text-cv-text-primary">
                        Opening:{" "}
                      </span>
                      {Math.round(100 - values[0])} of every 100 viewers left in
                      the first {checkpoints[0].label}.{" "}
                      {SEGMENT_FIXES.opening.fix}
                    </li>
                    {verdict?.endDrop && verdict.leak?.segment !== "ending" ? (
                      <li>
                        <span className="font-semibold text-cv-text-primary">
                          Ending:{" "}
                        </span>
                        the last quarter falls faster than the middle.{" "}
                        {SEGMENT_FIXES.ending.fix}
                      </li>
                    ) : null}
                    {verdict?.rises.length ? (
                      <li>
                        <span className="font-semibold text-cv-text-primary">
                          The line rises{" "}
                        </span>
                        between {formatDuration(verdict.rises[0].from)} and{" "}
                        {formatDuration(verdict.rises[0].to)}: people rewound or
                        replayed it. Find what&apos;s there and open with
                        something like it next time.
                      </li>
                    ) : null}
                  </ul>
                </>
              ) : (
                <p className="text-body text-cv-text-secondary">
                  Enter the length and all five points to see the line.
                </p>
              )}
              <p className="mt-auto text-caption leading-relaxed text-cv-text-tertiary">
                The readings are our rules of thumb, not the app&apos;s. Five
                points give a rough line, so check the real graph around the
                timestamps it flags.
              </p>
            </>
          )}
        </section>
      </div>

      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6"
        onClickCapture={() =>
          trackGoal("tool_cta_click", { tool: "retention_calculator" })
        }
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">
            Make the next version faster.
          </p>
          <p className="mt-1 text-body text-cv-text-secondary">
            Give CreatVid a topic and get a scripted, voiced video of{" "}
            {CREATVID.lengths} with visuals for every scene and word-by-word
            captions, so you can test a new opening on the same topic.
          </p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}

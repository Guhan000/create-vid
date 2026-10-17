export type AudioBenchmarkRun = {
  caseId: string;
  locale: string;
  kind: "narration" | "timed" | "music";
  variant: "control" | "candidate";
  modelId: string;
  scriptHash: string;
  voiceId: string;
  success: boolean;
  costUsd: number;
  latencyMs: number;
  reviewer: string;
  nativeReviewed: boolean;
  scores: {
    pronunciation: number;
    accent: number;
    naturalness: number;
    captions: number;
    timing: number;
    intelligibility: number;
  };
  integratedLufs: number;
  truePeakDbtp: number;
};
export const AUDIO_LAUNCH_LOCALES = [
  "en-US",
  "ta-IN",
  "hi-IN",
  "es-ES",
  "fr-FR",
  "ja-JP",
  "zh-CN",
  "ar-SA",
  "he-IL",
];
/** Evaluate supplied evidence; never invent native reviews, cost or provider measurements. */
export function assessAudioBenchmarks(
  runs: AudioBenchmarkRun[],
  locales = AUDIO_LAUNCH_LOCALES,
) {
  const issues: string[] = [];
  if (
    !locales.length ||
    new Set(locales).size !== locales.length ||
    locales.some((l) => !AUDIO_LAUNCH_LOCALES.includes(l))
  )
    throw new Error("Select supported unique launch locales.");
  if (
    !Array.isArray(runs) ||
    runs.some(
      (run) =>
        !run ||
        typeof run !== "object" ||
        [
          run.caseId,
          run.locale,
          run.modelId,
          run.scriptHash,
          run.voiceId,
          run.reviewer,
        ].some((value) => typeof value !== "string" || !value.trim()) ||
        !["narration", "timed", "music"].includes(run.kind) ||
        !["control", "candidate"].includes(run.variant),
    )
  )
    return {
      ready: false,
      issues: ["Malformed benchmark records or missing identifiers/reviewer."],
    };
  for (const locale of locales)
    for (const kind of ["narration", "timed", "music"] as const) {
      const subset = runs.filter((r) => r.locale === locale && r.kind === kind);
      const cases = [...new Set(subset.map((r) => r.caseId))];
      if (cases.length < 3)
        issues.push(`${locale}/${kind}: need at least three paired cases.`);
      for (const caseId of cases) {
        const pair = subset.filter((r) => r.caseId === caseId);
        const control = pair.find((r) => r.variant === "control"),
          candidate = pair.find((r) => r.variant === "candidate");
        const label = `${locale}/${kind}/${caseId}`;
        if (pair.length !== 2 || !control || !candidate) {
          issues.push(`${label}: missing or duplicate pair.`);
          continue;
        }
        if (
          !control.scriptHash ||
          control.scriptHash !== candidate.scriptHash ||
          control.voiceId !== candidate.voiceId
        )
          issues.push(`${label}: comparison inputs differ.`);
        for (const run of pair) {
          if (
            run.success !== true ||
            run.nativeReviewed !== true ||
            !run.reviewer?.trim() ||
            !run.modelId?.trim() ||
            !Number.isFinite(run.costUsd) ||
            run.costUsd < 0 ||
            !Number.isFinite(run.latencyMs) ||
            run.latencyMs <= 0
          )
            issues.push(
              `${label}/${run.variant}: incomplete successful reviewed evidence.`,
            );
          for (const key of [
            "pronunciation",
            "accent",
            "naturalness",
            "captions",
            "timing",
            "intelligibility",
          ] as const) {
            if (
              !Number.isFinite(run.scores?.[key]) ||
              run.scores[key] < 1 ||
              run.scores[key] > 5
            )
              issues.push(`${label}: missing ${key} score.`);
            if (
              run.variant === "candidate" &&
              (run.scores?.[key] < 4 ||
                run.scores?.[key] < control.scores?.[key])
            )
              issues.push(`${label}: ${key} quality regression.`);
          }
        }
        if (
          !Number.isFinite(candidate.integratedLufs) ||
          Math.abs(candidate.integratedLufs + 14) > 1 ||
          !Number.isFinite(candidate.truePeakDbtp) ||
          candidate.truePeakDbtp > -1
        )
          issues.push(`${label}: final mix not loudness/peak compliant.`);
        if (
          candidate.costUsd > control.costUsd ||
          candidate.latencyMs > control.latencyMs * 1.2
        )
          issues.push(
            `${label}: cost/latency regression requires explicit release decision.`,
          );
      }
    }
  return { ready: issues.length === 0, issues };
}

export const QUALITY_DIMENSIONS = ["script", "hook", "narration", "relevance", "continuity", "cuts", "transitions", "captions", "music", "motion", "artifacts"] as const;
export type BenchmarkRun = {
  caseId: string;
  variant: "control" | "candidate";
  runId: string;
  success: boolean;
  humanReviewed: boolean;
  costUsd: number | null;
  latencyMs: number;
  retries: number;
  usableSeconds: number;
  scores: Record<typeof QUALITY_DIMENSIONS[number], number>;
};

/** Unknown cost/review/coverage can never silently turn into a passing quality gate. */
export function evaluateBenchmark(runs: BenchmarkRun[], caseIds: string[], minimumRuns = 3) {
  if (!Number.isInteger(minimumRuns) || minimumRuns < 1) throw new Error("Invalid minimum benchmark repetitions.");
  const pending: string[] = [], failed: string[] = [], ids = new Set<string>();
  for (const run of runs) {
    if (!caseIds.includes(run.caseId) || !["control", "candidate"].includes(run.variant)
      || typeof run.runId !== "string" || !run.runId || ids.has(run.runId)) throw new Error("Invalid, duplicate or out-of-matrix benchmark run.");
    ids.add(run.runId);
    if (typeof run.success !== "boolean" || typeof run.humanReviewed !== "boolean"
      || !Number.isFinite(run.latencyMs) || run.latencyMs <= 0 || !Number.isInteger(run.retries) || run.retries < 0
      || !Number.isFinite(run.usableSeconds) || run.usableSeconds < 0 || (!run.success && run.usableSeconds !== 0)
      || (run.success && run.usableSeconds <= 0)) throw new Error("Invalid benchmark measurements.");
    if (run.costUsd === null) pending.push(`${run.runId}: billed cost missing`);
    else if (!Number.isFinite(run.costUsd) || run.costUsd <= 0) throw new Error("Cost must include all paid attempts, QA and rendering.");
    if (!run.humanReviewed) pending.push(`${run.runId}: human review missing`);
    if (run.success) for (const key of QUALITY_DIMENSIONS) {
      const score = run.scores?.[key];
      if (!Number.isFinite(score) || score < 1 || score > 5) pending.push(`${run.runId}: ${key} score missing/invalid`);
      else if (run.variant === "candidate" && score < 4) failed.push(`${run.runId}: ${key} below 4/5`);
    }
  }
  for (const caseId of caseIds) {
    const counts = ["control", "candidate"].map((variant) => runs.filter((r) => r.caseId === caseId && r.variant === variant).length);
    if (counts[0] !== counts[1]) pending.push(`${caseId}: unbalanced control/candidate repetitions`);
    for (const variant of ["control", "candidate"] as const) {
      if (runs.filter((r) => r.caseId === caseId && r.variant === variant).length < minimumRuns) pending.push(`${caseId}: ${variant} needs ${minimumRuns} runs`);
    }
  }
  const summarize = (variant: BenchmarkRun["variant"]) => {
    const selected = runs.filter((r) => r.variant === variant), successes = selected.filter((r) => r.success);
    const seconds = selected.reduce((sum, r) => sum + r.usableSeconds, 0);
    const latencies = selected.map((r) => r.latencyMs).sort((a, b) => a - b);
    return { count: selected.length, failureRate: selected.length ? 1 - successes.length / selected.length : null,
      retryRate: selected.length ? selected.filter((r) => r.retries > 0).length / selected.length : null,
      costPerUsableSecond: selected.length && seconds > 0 && selected.every((r) => r.costUsd !== null)
        ? selected.reduce((sum, r) => sum + r.costUsd!, 0) / seconds : null,
      p95LatencyMs: latencies[Math.max(0, Math.ceil(latencies.length * 0.95) - 1)] ?? null };
  };
  const control = summarize("control"), candidate = summarize("candidate");
  if (control.costPerUsableSecond === null) pending.push("No complete control cost-per-usable-second baseline");
  if (candidate.failureRate !== null && control.failureRate !== null && candidate.failureRate > control.failureRate) failed.push("Candidate failure rate regressed");
  if (candidate.retryRate !== null && control.retryRate !== null && candidate.retryRate > control.retryRate) failed.push("Candidate retry rate regressed");
  if (candidate.costPerUsableSecond !== null && control.costPerUsableSecond !== null && candidate.costPerUsableSecond > control.costPerUsableSecond) failed.push("Candidate cost per usable second regressed");
  if (candidate.p95LatencyMs !== null && control.p95LatencyMs !== null && candidate.p95LatencyMs > control.p95LatencyMs * 1.2) failed.push("Candidate p95 latency exceeds 20% tolerance");
  let qualityImproved = false;
  for (const caseId of caseIds) for (const key of QUALITY_DIMENSIONS) {
    const mean = (variant: BenchmarkRun["variant"]) => {
      const selected = runs.filter((r) => r.caseId === caseId && r.variant === variant && r.success);
      return selected.length ? selected.reduce((sum, r) => sum + r.scores[key], 0) / selected.length : null;
    };
    const before = mean("control"), after = mean("candidate");
    if (before === null) pending.push(`${caseId}: no usable control for ${key}`);
    if (after === null) failed.push(`${caseId}: no usable candidate`);
    else if (before !== null && after < before) failed.push(`${caseId}: ${key} regressed`);
    else if (before !== null && after > before) qualityImproved = true;
  }
  const cheaper = candidate.costPerUsableSecond !== null && control.costPerUsableSecond !== null && candidate.costPerUsableSecond < control.costPerUsableSecond;
  if (!pending.length && !qualityImproved && !cheaper) failed.push("Candidate has not demonstrated better quality or cost per usable second");
  return { status: pending.length ? "incomplete" : failed.length ? "failed" : "passed", pending, failed, control, candidate };
}

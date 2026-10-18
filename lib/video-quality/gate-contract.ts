export type QaStage = "script" | "pre_render" | "final";
export type QaMode = "off" | "shadow" | "enforce";
export type QualityCheck = {
  id: string;
  status: "passed" | "failed" | "unverified";
  detail: string;
};
export type QualityReport = {
  version: 1;
  stage: QaStage;
  mode: QaMode;
  requireComplete: boolean;
  fingerprint: string;
  checkedAt: string;
  status: "passed" | "failed" | "needs_review";
  checks: QualityCheck[];
  reviewer?: { model: string; inputTokens: number; outputTokens: number };
};
export function qaPolicy(stage: QaStage) {
  const mode = process.env[`VIDEO_QA_${stage.toUpperCase()}_MODE`] ?? "off";
  if (!["off", "shadow", "enforce"].includes(mode))
    throw new Error(`Invalid VIDEO_QA_${stage.toUpperCase()}_MODE.`);
  const complete = process.env.VIDEO_QA_REQUIRE_COMPLETE ?? "false";
  if (!["true", "false"].includes(complete))
    throw new Error("Invalid VIDEO_QA_REQUIRE_COMPLETE.");
  return { mode: mode as QaMode, requireComplete: complete === "true" };
}
export function reportStatus(checks: QualityCheck[]): QualityReport["status"] {
  return checks.some((c) => c.status === "failed")
    ? "failed"
    : !checks.length || checks.some((c) => c.status === "unverified")
      ? "needs_review"
      : "passed";
}
export function enforceQualityReport(report: QualityReport): void {
  if (
    report.mode === "enforce" &&
    (report.status === "failed" ||
      (report.requireComplete && report.status !== "passed"))
  ) {
    const ids = report.checks
      .filter((c) => c.status !== "passed")
      .map((c) => c.id)
      .join(", ");
    throw new Error(
      `Video quality rejected (${report.stage}): ${ids}. Inspect the persisted quality report.`,
    );
  }
}
export const check = (
  id: string,
  condition: boolean,
  detail: string,
): QualityCheck => ({ id, status: condition ? "passed" : "failed", detail });
export const unverified = (id: string, detail: string): QualityCheck => ({
  id,
  status: "unverified",
  detail,
});

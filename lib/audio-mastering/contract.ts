export type MasteringKind = "voice" | "music" | "video";
export type LoudnessMeasurement = {
  integratedLufs: number;
  truePeakDbtp: number;
  loudnessRangeLu: number;
};
export type MasteringReport = {
  version: 1;
  kind: MasteringKind;
  targetLufs: number;
  ceilingDbtp: number;
  before: LoudnessMeasurement;
  after: LoudnessMeasurement;
};
export const MASTERING_TARGETS = {
  voice: -16,
  music: -20,
  video: -14,
} as const;
export function validateMasteringReport(
  raw: unknown,
  kind: MasteringKind,
): MasteringReport {
  const report = raw as MasteringReport;
  if (
    !report ||
    report.version !== 1 ||
    report.kind !== kind ||
    report.targetLufs !== MASTERING_TARGETS[kind] ||
    report.ceilingDbtp !== -1
  )
    throw new Error("Invalid mastering report.");
  for (const sample of [report.before, report.after]) {
    if (
      !sample ||
      ![
        sample.integratedLufs,
        sample.truePeakDbtp,
        sample.loudnessRangeLu,
      ].every(Number.isFinite)
    )
      throw new Error("Missing measured loudness.");
  }
  if (
    Math.abs(report.after.integratedLufs - report.targetLufs) > 1 ||
    report.after.truePeakDbtp > -1
  )
    throw new Error("Audio mastering failed measured loudness/peak gate.");
  return report;
}

/**
 * Script check and Rewrite (R1a · A3). Before any credits are spent, the
 * check says whether a script works for the chosen length and format.
 * It runs in two layers:
 * - Rules in code, free: is the speech too long or short, who says each
 *   line, are scene changes clear, how many people are in a scene, are any
 *   lines too long.
 * - The planner model's review (thinking low, about $0.01): hook, payoff,
 *   whether it can be filmed, and whether the narration angle holds.
 * The user's own timing, scene count and narration angle are never flagged
 * as problems. Rewrite polishes the script while keeping those.
 */
import { LlmError, type LlmClient } from "@/lib/llm/gemini";
import { readBrief, speechSeconds, type BriefMode } from "./brief";
import { CHECK_SCHEMA, REWRITE_SCHEMA, checkSystem, rewriteSystem } from "./planner-prompts";
import { plannerSettings, type PlanInput } from "./planner";

export type CheckIssue = { severity: "blocker" | "warning" | "tip"; quote?: string; problem: string; fix: string; source: "rules" | "review" };
export type ScriptCheck = {
  verdict: "good" | "fixable" | "needs_work";
  score?: number;
  summary: string;
  strengths: string[];
  issues: CheckIssue[];
  /** Seconds the spoken lines need, and the video's length. */
  speechSeconds: number;
  targetSeconds: number;
  /** What was taken from the user's own words. */
  notes: string[];
  /** True when the model's review ran (live mode). */
  reviewed: boolean;
  costUsd: number;
};

type CheckInput = Omit<PlanInput, "mode"> & { mode?: BriefMode };

const RANK = { good: 0, fixable: 1, needs_work: 2 } as const;
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** The free checks, in code (pure; tested). */
export function scriptRules(input: CheckInput): Omit<ScriptCheck, "reviewed" | "costUsd" | "strengths" | "score"> {
  const brief = readBrief({ mode: "script", text: input.text, pickerSeconds: input.targetSeconds });
  const issues: CheckIssue[] = [];
  const add = (severity: CheckIssue["severity"], problem: string, fix: string, quote?: string) => issues.push({ severity, problem, fix, source: "rules", ...(quote ? { quote } : {}) });
  const script = brief.script!;
  const spoken = script.lines.filter((l) => l.kind !== "action");
  const target = brief.targetSeconds;
  if (!brief.text) {
    add("blocker", "The script is empty.", "Write the lines and actions, or switch to Idea and describe the video.");
    return { verdict: "needs_work", summary: "There's no script yet.", issues, speechSeconds: 0, targetSeconds: target, notes: brief.notes };
  }
  const dialogue = spoken.filter((l) => l.kind === "dialogue").reduce((a, l) => a + speechSeconds(l.text, "dialogue"), 0);
  const narration = spoken.filter((l) => l.kind === "narration").reduce((a, l) => a + speechSeconds(l.text, "narration"), 0);
  const need = Math.round(dialogue + narration);
  const allWords = spoken.reduce((a, l) => a + words(l.text), 0);
  if (need > target * 1.5) {
    const cut = Math.round(allWords * (1 - target / need));
    add("blocker", `The lines need about ${need} s, but the video is ${target} s.`, `Cut about ${cut} words, or make the video about ${Math.ceil(need / 5) * 5} s long.`);
  } else if (need > target * 1.05) {
    add("warning", `The lines need about ${need} s for a ${target} s video, so they'd feel rushed.`, `Trim about ${Math.round(allWords * (1 - target / need))} words, or add ${need - target} s.`);
  } else if (spoken.length && need < target * 0.25 && !script.lines.some((l) => l.kind === "action")) {
    add("tip", `The lines only fill about ${need} s of ${target} s.`, "Add actions between lines (what people do and how they react), or shorten the video.");
  }
  const unnamed = spoken.filter((l) => l.kind === "dialogue" && !l.speaker);
  if (unnamed.length) add("warning", `${unnamed.length === 1 ? "A line has" : `${unnamed.length} lines have`} no speaker.`, 'Start each spoken line with a name, like "Mia: Who\'s there?".', unnamed[0].text.slice(0, 80));
  const structured = script.scenes.some((sc) => sc.heading || sc.from !== undefined) || script.scenes.length > 1;
  if (target > 45 && !structured && script.lines.length > 6) {
    add("tip", "There are no scene breaks, so the planner decides where cuts go.", 'Mark scenes ("Scene 1", "Scene 2") or timings ("0-7 sec:") to choose them yourself.');
  }
  for (const [i, sc] of script.scenes.entries()) {
    const people = new Set(sc.lineIds.map((id) => script.lines.find((l) => l.id === id)?.speaker).filter(Boolean));
    if (people.size > 4) add("warning", `Scene ${i + 1} has ${people.size} speakers; video models lose track of faces beyond 4 people in a shot.`, "Split the scene, or keep some characters off screen.");
  }
  const long = spoken.find((l) => words(l.text) > 30);
  if (long) add("tip", "A line runs over 30 words; long speeches look static on screen.", "Split it into shorter lines, with an action or reaction between them.", long.text.slice(0, 80));
  const verdict: ScriptCheck["verdict"] = issues.some((i) => i.severity === "blocker") ? "needs_work" : issues.some((i) => i.severity === "warning") ? "fixable" : "good";
  const summary =
    verdict === "good" ? `Looks good for a ${target} s video.` : verdict === "fixable" ? "It works with a small fix." : "It needs changes before it can be made well.";
  return { verdict, summary, issues, speechSeconds: need, targetSeconds: target, notes: brief.notes };
}

export async function checkScript(input: CheckInput, llm: LlmClient | null): Promise<ScriptCheck> {
  const rules = scriptRules(input);
  const base: ScriptCheck = { ...rules, strengths: [], reviewed: false, costUsd: 0 };
  if (!llm || !input.text.trim()) return base;
  const brief = readBrief({ mode: "script", text: input.text, pickerSeconds: input.targetSeconds });
  const s = plannerSettings({ ...input, mode: "script" });
  try {
    const res = await llm.json({
      task: "check",
      system: checkSystem(brief, s),
      user: `CODE CHECKS ALREADY FOUND (don't repeat them):\n${rules.issues.map((i) => `- ${i.problem}`).join("\n") || "- none"}\n\nSCRIPT:\n<<<\n${brief.text}\n>>>`,
      schema: CHECK_SCHEMA,
      temperature: 0.3,
      thinking: "low",
    });
    const v = res.value as Record<string, unknown>;
    const verdict = (["good", "fixable", "needs_work"] as const).find((x) => x === v.verdict) ?? "fixable";
    const review: CheckIssue[] = (Array.isArray(v.issues) ? v.issues : []).filter((i): i is Record<string, unknown> => typeof i === "object" && i !== null && typeof i.problem === "string").slice(0, 6).map((i) => ({
      severity: i.severity === "blocker" || i.severity === "warning" ? i.severity : "tip",
      problem: String(i.problem).slice(0, 300),
      fix: String(i.fix ?? "").slice(0, 300),
      source: "review" as const,
      ...(typeof i.quote === "string" && i.quote.trim() ? { quote: i.quote.slice(0, 120) } : {}),
    }));
    const worst = RANK[verdict] > RANK[rules.verdict] ? verdict : rules.verdict;
    return {
      ...base,
      verdict: worst,
      ...(Number.isInteger(v.score) ? { score: Math.min(10, Math.max(1, v.score as number)) } : {}),
      summary: typeof v.summary === "string" && v.summary.trim() ? v.summary.trim().slice(0, 400) : rules.summary,
      strengths: (Array.isArray(v.strengths) ? v.strengths : []).filter((x): x is string => typeof x === "string").slice(0, 4),
      issues: [...rules.issues, ...review].sort((a, b) => ["blocker", "warning", "tip"].indexOf(a.severity) - ["blocker", "warning", "tip"].indexOf(b.severity)),
      reviewed: true,
      costUsd: res.costUsd,
    };
  } catch (err) {
    if (err instanceof LlmError || (err as { name?: string })?.name === "LlmError") return base;
    throw err;
  }
}

export type ScriptRewrite = { script: string; changes: string[]; costUsd: number };

/** ✨ Rewrite: a stronger version of the script that keeps the user's timing, scenes, angle and format. */
export async function rewriteScript(input: CheckInput, llm: LlmClient): Promise<ScriptRewrite> {
  const brief = readBrief({ mode: "script", text: input.text, pickerSeconds: input.targetSeconds });
  const s = plannerSettings({ ...input, mode: "script" });
  const res = await llm.json({ task: "rewrite", system: rewriteSystem(brief, s), user: `SCRIPT:\n<<<\n${brief.text}\n>>>`, schema: REWRITE_SCHEMA, temperature: 0.7, thinking: "high" });
  const v = res.value as Record<string, unknown>;
  const script = typeof v.script === "string" ? v.script.trim() : "";
  if (!script) throw new LlmError("The rewrite came back empty.", "empty");
  return { script, changes: (Array.isArray(v.changes) ? v.changes : []).filter((x): x is string => typeof x === "string").slice(0, 8), costUsd: res.costUsd };
}

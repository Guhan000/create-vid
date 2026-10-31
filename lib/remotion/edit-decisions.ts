import type { VideoGenerationTranscript } from "../types/database";
import type { VideoScriptPack } from "../video-script/types";
import type { ProductionPlan } from "../video-script/production-plan";
import { buildAudioTimeline, shotSegments } from "./audio-timeline";
import { VIDEO_FPS } from "./composition-config";

export type EditDecision = {
  index: number;
  beatIndex: number;
  startFrame: number;
  endFrame: number;
  cutReason: "opening" | "anchor" | "sentence" | "pause" | "emphasis" | "breath";
  transition: { kind: "cut" | "match_cut" | "dissolve" | "accent"; frames: number };
  focalPoint: { x: number; y: number };
  motion: string;
  motionIntensity: number;
};
export type EditDecisionList = {
  version: 1;
  fps: number;
  durationInFrames: number;
  sourceDurationSeconds: number;
  shots: EditDecision[];
};

export function validateEditDecisionList(edits: EditDecisionList, indices: number[], sourceSeconds: number): void {
  const finite = (n: number) => Number.isFinite(n);
  if (edits.version !== 1 || edits.fps !== VIDEO_FPS || !finite(edits.sourceDurationSeconds)
    || edits.sourceDurationSeconds <= 0 || edits.sourceDurationSeconds > 120
    || Math.abs(edits.sourceDurationSeconds - sourceSeconds) > 1 / VIDEO_FPS
    || !Number.isInteger(edits.durationInFrames) || edits.durationInFrames !== Math.ceil(edits.sourceDurationSeconds * VIDEO_FPS)
    || !Array.isArray(edits.shots) || edits.shots.length < 1 || edits.shots.length > 28 || edits.shots.length !== indices.length
    || edits.shots.some((shot, i) => shot.index !== indices[i]
      || !Number.isInteger(shot.startFrame) || !Number.isInteger(shot.endFrame)
      || shot.startFrame !== (edits.shots[i - 1]?.endFrame ?? 0) || shot.endFrame <= shot.startFrame
      || !shot.transition || !["cut", "match_cut", "dissolve", "accent"].includes(shot.transition.kind)
      || !Number.isInteger(shot.transition.frames) || shot.transition.frames < 0 || shot.transition.frames > 8 || shot.transition.frames > shot.startFrame
      || (["cut", "match_cut"].includes(shot.transition.kind) ? shot.transition.frames !== 0 : shot.transition.frames < 3)
      || !shot.focalPoint || [shot.focalPoint.x, shot.focalPoint.y, shot.motionIntensity].some((n) => !finite(n) || n < 0 || n > 1))
    || edits.shots.at(-1)?.endFrame !== edits.durationInFrames) {
    throw new Error("Edit decisions do not match the persisted shot assets or narration.");
  }
}

/** Evidence-based cut candidates only. Silence is measurable; emphasis is script intent,
 * and breaths are accepted only when the transcript explicitly labels an audio event. */
export function narrationCutCandidates(transcript: VideoGenerationTranscript, plan: ProductionPlan,
  anchors: number[]): { frame: number; reason: EditDecision["cutReason"] }[] {
  const words = transcript.words.filter((w) => w.type === "word");
  const emphasis = plan.beats.flatMap((beat) => beat.emphasis).map((s) => s.toLocaleLowerCase());
  const candidates = new Map<number, EditDecision["cutReason"]>();
  for (let i = 1; i < words.length; i++) {
    const previous = words[i - 1], next = words[i];
    // A frame boundary must fit between complete words, including frame quantization.
    const earliest = Math.ceil(previous.end * VIDEO_FPS - 1e-7);
    const latest = Math.floor(next.start * VIDEO_FPS + 1e-7);
    if (earliest > latest) continue;
    const nearbyAnchor = anchors.some((time) => Math.abs(time - next.start) < 0.05);
    const sentence = /[.!?。！？]["'”’]*$/u.test(previous.text);
    const breath = transcript.words.some((w) => w.type !== "word" && /breath|inhale|exhale/i.test(w.text)
      && w.start >= previous.end && w.end <= next.start);
    const emphasized = emphasis.some((phrase) => phrase.startsWith(next.text.toLocaleLowerCase()));
    const pause = next.start - previous.end >= 0.18;
    if (!nearbyAnchor && !sentence && !breath && !emphasized && !pause) continue;
    const frame = pause ? Math.round((earliest + latest) / 2) : latest;
    candidates.set(frame, breath ? "breath" : sentence ? "sentence" : pause ? "pause" : emphasized ? "emphasis" : "anchor");
  }
  return [...candidates].map(([frame, reason]) => ({ frame, reason })).sort((a, b) => a.frame - b.frame);
}

/** Select meaningful boundaries with bounded dynamic programming, never proportional cuts. */
export function buildEditDecisionList(script: VideoScriptPack, transcript: VideoGenerationTranscript,
  targetDuration: 30 | 60 | 90,
  /** Pipeline v2 passes its natural window (±8s incl. tail); v1 keeps max(3s, 15%). */
  toleranceSeconds?: number): EditDecisionList {
  if (!script.productionPlan) throw new Error("Shot editing requires a valid production plan; regenerate with planning enabled.");
  const plan = script.productionPlan;
  const timeline = buildAudioTimeline({ scenes: script.scenes.map((s) => ({ ...s, image: null })),
    transcript, plan, durationSeconds: targetDuration, locale: script.narrationLocale ?? plan.locale });
  if (timeline.shotStatus !== "matched" || !timeline.shots) throw new Error("Shot editing needs confident word alignment; retranscribe or regenerate narration.");
  const sourceDurationSeconds = timeline.shots.sourceDurationSeconds;
  if (Math.abs(sourceDurationSeconds - targetDuration) > (toleranceSeconds ?? Math.max(3, targetDuration * 0.15))) {
    throw new Error("Narration exceeds the 15% runtime tolerance; regenerate narration instead of stretching it.");
  }
  const total = Math.ceil(sourceDurationSeconds * VIDEO_FPS);
  const candidates = narrationCutCandidates(transcript, plan, timeline.shots.segments.map((s) => s.startSec));
  const boundaries = [{ frame: 0, reason: "opening" as const }, ...candidates.filter((c) => c.frame > 0 && c.frame < total),
    { frame: total, reason: "pause" as const }];
  if (boundaries.length > 2500) throw new Error("Too many cut candidates.");
  let states = new Map<number, { cost: number; path: number[] }>([[0, { cost: 0, path: [0] }]]);
  for (let i = 0; i < plan.shots.length; i++) {
    const shot = plan.shots[i], beat = plan.beats.find((b) => b.sceneIndex === shot.beatIndex)!;
    const reveal = /reveal|payoff|emotion/i.test(`${beat.purpose} ${beat.emotion}`);
    // Ordinary shots may run to 5s: with a 4s cap the allowed shot counts could
    // not cover 60/90s narration (14 shots x 4s < 60s) and every edit failed.
    const min = i === 0 ? 0.8 : 2.5, max = i === 0 ? 2 : reveal ? 6 : 5;
    const last = i === plan.shots.length - 1;
    const next = new Map<number, { cost: number; path: number[] }>();
    for (const [previousIndex, state] of states) {
      for (let j = previousIndex + 1; j < boundaries.length; j++) {
        const seconds = (boundaries[j].frame - boundaries[previousIndex].frame) / VIDEO_FPS;
        if (seconds > max + 1 / VIDEO_FPS) break;
        if (seconds < min - 1 / VIDEO_FPS || (last !== (j === boundaries.length - 1))) continue;
        const intendedEnd = timeline.shots.segments[i].endSec * VIDEO_FPS;
        // Don't drift a visual into a different phrase merely to satisfy pacing.
        if (!last && Math.abs(boundaries[j].frame - intendedEnd) > VIDEO_FPS) continue;
        const cost = state.cost + ((boundaries[j].frame - intendedEnd) / VIDEO_FPS) ** 2;
        if (!next.has(j) || next.get(j)!.cost > cost) next.set(j, { cost, path: [...state.path, j] });
      }
    }
    states = next;
  }
  const path = states.get(boundaries.length - 1)?.path;
  if (!path) throw new Error("No safe phrase-aligned edit meets shot pacing; regenerate the shot plan or narration. No arbitrary cuts were rendered.");
  const cuts = plan.shots.length - 1;
  const dissolveCount = Math.round(cuts * 0.15), accentCount = cuts >= 10 ? Math.round(cuts * 0.07) : 0;
  // Prefer explicitly motivated transitions, while keeping hard cuts dominant.
  const ranked = plan.shots.slice(1).map((s, i) => ({ index: i + 1, priority: s.transitionIntent === "cut" ? 0 : 1 }))
    .sort((a, b) => b.priority - a.priority || a.index - b.index);
  const soft = new Set(ranked.slice(0, dissolveCount).map((s) => s.index));
  const accents = new Set(ranked.slice(dissolveCount).filter((s) => /reveal|payoff/i.test(plan.beats.find((b) => b.sceneIndex === plan.shots[s.index].beatIndex)!.purpose))
    .slice(0, accentCount).map((s) => s.index));
  return { version: 1, fps: VIDEO_FPS, durationInFrames: total, sourceDurationSeconds,
    shots: plan.shots.map((shot, i) => ({ index: shot.index, beatIndex: shot.beatIndex,
      startFrame: boundaries[path[i]].frame, endFrame: boundaries[path[i + 1]].frame,
      cutReason: boundaries[path[i]].reason,
      transition: { kind: soft.has(i) ? shot.transitionIntent === "match_cut" ? "match_cut" : "dissolve" : accents.has(i) ? "accent" : "cut",
        frames: soft.has(i) ? shot.transitionIntent === "match_cut" ? 0 : 6 : accents.has(i) ? 4 : 0 },
      focalPoint: shot.focalCoordinates ?? { x: 0.5, y: 0.45 }, motion: shot.motion,
      motionIntensity: shot.motionIntensity ?? 0.35 })) };
}

export function scriptForEdits(script: VideoScriptPack, edits: EditDecisionList): VideoScriptPack {
  const plan = script.productionPlan!;
  if (!plan || edits.shots.length !== plan.shots.length || edits.shots.some((s, i) => s.index !== plan.shots[i].index)) throw new Error("Edit decisions do not match the production plan.");
  const narration = new Map(shotSegments(plan).map((s) => [s.index, s.text]));
  return { ...script, editDecisionList: edits, scenes: plan.shots.map((shot, i) => ({
    index: shot.index, voiceover: narration.get(shot.index)!,
    editDurationSeconds: (edits.shots[i].endFrame - edits.shots[i].startFrame + edits.shots[i].transition.frames) / edits.fps,
    imagePrompt: [shot.imagePrompt, `Continuity: ${shot.continuity}.`, `Subject: ${shot.subject}. Location: ${shot.location}. Focal point: ${shot.focalPoint}.`, shot.negativePrompt].join("\n"),
    videoPrompt: [`Action: ${shot.action}. Camera: ${shot.camera}. Motion: ${shot.motion}.`, shot.videoPrompt, `Continuity: ${shot.continuity}.`, shot.negativePrompt].join("\n"),
    stockSearchQuery: shot.stockSearchQuery === "none" ? shot.subject : shot.stockSearchQuery ?? shot.subject,
    localizedStockSearchQuery: shot.localizedStockSearchQuery === "none" ? null : shot.localizedStockSearchQuery,
  })) };
}

/** Trim at normal speed, use small slowdowns only when needed, hold <=0.4s.
 * Larger mismatches fail before rendering and require asset replacement. */
export function fitEditedClip(sourceSeconds: number, frames: number, fps = VIDEO_FPS) {
  if (!Number.isFinite(sourceSeconds) || sourceSeconds <= 0 || frames < 1) throw new Error("Clip duration could not be measured; regenerate the clip.");
  const seconds = frames / fps;
  const rate = sourceSeconds >= seconds ? 1 : sourceSeconds / seconds >= 0.95 ? sourceSeconds / seconds : 0.95;
  const playFrames = Math.min(frames, Math.floor(sourceSeconds / rate * fps));
  if (frames - playFrames > Math.floor(0.4 * fps)) throw new Error("Clip is too short for its edit; replace it instead of stretching footage.");
  return { rate, playFrames, holdFrames: frames - playFrames };
}

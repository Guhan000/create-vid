import type { VideoGenerationScene, VideoGenerationTranscript } from "../types/database";
import { parseProductionPlan, type ProductionPlan } from "../video-script/production-plan";
import { alignNarrationSegments, type NarrationAlignment, type NarrationSegment } from "./narration-alignment";

export type AudioTimeline = {
  version: 1;
  timebase: "source_audio_seconds";
  scenes: NarrationAlignment;
  shots: NarrationAlignment | null;
  shotStatus: "unavailable" | "invalid_plan" | "matched" | "estimated";
};

/** Split spoken text at ordered plan anchors; retain introductory text in the first shot. */
export function shotSegments(plan: ProductionPlan): NarrationSegment[] {
  return plan.beats.flatMap((beat) => {
    const shots = plan.shots.filter((shot) => shot.beatIndex === beat.sceneIndex);
    let cursor = 0;
    const offsets = shots.map((shot) => {
      const start = beat.text.indexOf(shot.anchorPhrase, cursor);
      if (start < 0) throw new Error("Invalid shot anchor.");
      cursor = start + shot.anchorPhrase.length;
      return start;
    });
    return shots.map((shot, i) => ({ index: shot.index,
      text: beat.text.slice(i === 0 ? 0 : offsets[i], offsets[i + 1] ?? beat.text.length).trim() }));
  });
}

/** The shot timeline is preparation for future shot assets, not permission to duplicate clips. */
export function buildAudioTimeline(params: {
  scenes: VideoGenerationScene[]; transcript: VideoGenerationTranscript;
  plan: ProductionPlan | null; durationSeconds: 30 | 60 | 90; locale: string;
}): AudioTimeline {
  const scenes = [...params.scenes].sort((a, b) => a.index - b.index);
  const sceneAlignment = alignNarrationSegments(scenes.map((scene) => ({ index: scene.index, text: scene.voiceover })), params.transcript);
  const base: AudioTimeline = { version: 1, timebase: "source_audio_seconds", scenes: sceneAlignment, shots: null, shotStatus: "unavailable" };
  if (!params.plan) return base;
  try {
    const plan = parseProductionPlan(params.plan, { title: "Alignment",
      fullVoiceoverScript: scenes.map((scene) => scene.voiceover).join(" "), scenes }, params.durationSeconds, params.locale);
    const shots = alignNarrationSegments(shotSegments(plan), params.transcript);
    const consistent = sceneAlignment.method === "matched" && plan.beats.every((beat) => {
      const parent = sceneAlignment.segments.find((scene) => scene.index === beat.sceneIndex);
      const children = plan.shots.filter((shot) => shot.beatIndex === beat.sceneIndex)
        .map((shot) => shots.segments.find((segment) => segment.index === shot.index)!);
      return parent && children.length > 0 && Math.abs(children[0].startSec - parent.startSec) < 0.001
        && Math.abs(children[children.length - 1].endSec - parent.endSec) < 0.001;
    });
    if (shots.method === "matched" && !consistent) {
      shots.method = "estimated";
      shots.reason = "ambiguous_boundary";
    }
    return { ...base, shots, shotStatus: shots.method };
  } catch {
    return { ...base, shotStatus: "invalid_plan" };
  }
}

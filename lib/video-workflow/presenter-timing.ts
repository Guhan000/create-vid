import type { VideoScriptPack } from "@/lib/video-script/types";

const MAX_PRESENTER_SCENE_DURATION_SECONDS = 10;
const MIN_PRESENTER_SCENE_DURATION_SECONDS = 3;

function countSpokenWords(text: string): number {
  return text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function presenterSceneDurationMap(params: {
  script: VideoScriptPack;
  totalDurationSeconds: 30 | 60 | 90;
}): Map<number, number> {
  const scenes = [...params.script.scenes].sort((a, b) => a.index - b.index);
  if (scenes.length === 0) {
    return new Map();
  }

  const max = MAX_PRESENTER_SCENE_DURATION_SECONDS;
  const min = Math.min(
    max,
    Math.max(
      1,
      Math.min(
        MIN_PRESENTER_SCENE_DURATION_SECONDS,
        Math.floor(params.totalDurationSeconds / scenes.length),
      ),
    ),
  );
  const feasibleTotal = clamp(
    params.totalDurationSeconds,
    min * scenes.length,
    max * scenes.length,
  );
  const weights = scenes.map((scene) =>
    Math.max(1, countSpokenWords(scene.voiceover)),
  );
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const durations = scenes.map(() => min);
  let remaining = feasibleTotal - durations.reduce((sum, value) => sum + value, 0);

  const extras = weights.map((weight) =>
    totalWeight > 0 ? (remaining * weight) / totalWeight : 0,
  );
  const fractions: Array<{ index: number; fraction: number }> = [];
  for (let index = 0; index < durations.length; index++) {
    const capacity = max - durations[index];
    const whole = Math.min(capacity, Math.floor(extras[index]));
    durations[index] += whole;
    remaining -= whole;
    fractions.push({ index, fraction: extras[index] - whole });
  }

  fractions.sort((a, b) => b.fraction - a.fraction);
  while (remaining > 0) {
    let changed = false;
    for (const item of fractions) {
      if (remaining <= 0) break;
      if (durations[item.index] >= max) continue;
      durations[item.index] += 1;
      remaining -= 1;
      changed = true;
    }
    if (!changed) break;
  }

  return new Map(scenes.map((scene, index) => [scene.index, durations[index]]));
}

export function presenterSpeechTargetDurationSeconds(sceneDurationSeconds: number): number {
  if (!Number.isFinite(sceneDurationSeconds) || sceneDurationSeconds <= 0) {
    return 1;
  }
  const tailBufferSeconds = Math.min(0.8, Math.max(0.35, sceneDurationSeconds * 0.08));
  return Math.max(1, sceneDurationSeconds - tailBufferSeconds);
}

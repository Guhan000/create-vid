/** Offline config validation. Never print credential values or contact providers. */
export function validateQualityEnvironment(
  env: Record<string, string | undefined>,
) {
  const errors: string[] = [],
    warnings: string[] = [];
  const flags = [
    "VIDEO_SCRIPT_PLANNING_ENABLED",
    "VIDEO_SCRIPT_ROLLOUT_ENABLED",
    "VIDEO_SHOT_EDITING_ENABLED",
    "VIDEO_EXACT_ALIGNMENT_ENABLED",
    "VIDEO_DIRECTED_STILL_MOTION_ENABLED",
    "VIDEO_FLUX3_PREMIUM_ENABLED",
    "VIDEO_FLUX3_CONTINUITY_ENABLED",
    "VIDEO_PVIDEO2_ENABLED",
    "VIDEO_PVIDEO2_END_FRAME_ENABLED",
    "VIDEO_VISUAL_QA_ENABLED",
    "VIDEO_STORY_VOICE_ENABLED",
    "VIDEO_MULTILINGUAL_CAPTIONS_ENABLED",
    "VIDEO_STORY_MUSIC_ENABLED",
    "VIDEO_MUSIC_DUCKING_ENABLED",
    "VIDEO_AUDIO_MASTERING_ENABLED",
    "VIDEO_QA_MEDIA_INSPECTION_ENABLED",
    "VIDEO_QA_REQUIRE_COMPLETE",
    "VIDEO_TRANSITION_SFX_ENABLED",
  ];
  for (const key of flags)
    if (env[key] !== undefined && !["true", "false"].includes(env[key]!))
      errors.push(`${key} must be true or false.`);
  for (const stage of ["SCRIPT", "PRE_RENDER", "FINAL"])
    if (
      env[`VIDEO_QA_${stage}_MODE`] !== undefined &&
      !["off", "shadow", "enforce"].includes(env[`VIDEO_QA_${stage}_MODE`]!)
    )
      errors.push(`VIDEO_QA_${stage}_MODE must be off, shadow or enforce.`);
  if (
    env.VIDEO_SHOT_EDITING_ENABLED === "true" &&
    (env.VIDEO_SCRIPT_PLANNING_ENABLED !== "true" ||
      env.VIDEO_EXACT_ALIGNMENT_ENABLED === "false")
  )
    errors.push("Shot editing requires planning and exact alignment.");
  if (
    env.VIDEO_PVIDEO2_END_FRAME_ENABLED === "true" &&
    env.VIDEO_PVIDEO2_ENABLED !== "true"
  )
    errors.push("P-Video ending frames require P-Video 2.");
  if (
    env.VIDEO_PVIDEO2_PROFILE &&
    !["preview", "final"].includes(env.VIDEO_PVIDEO2_PROFILE)
  )
    errors.push("VIDEO_PVIDEO2_PROFILE must be preview or final.");
  if (env.VIDEO_PVIDEO2_PROFILE === "preview")
    warnings.push("P-Video preview is not a production quality profile.");
  if (
    env.VIDEO_PIPELINE_V2 !== undefined &&
    !["off", "allowlist", "on"].includes(env.VIDEO_PIPELINE_V2)
  )
    errors.push("VIDEO_PIPELINE_V2 must be off, allowlist or on.");
  if (
    env.VIDEO_PIPELINE_V2 === "allowlist" &&
    !(env.VIDEO_PIPELINE_V2_USER_IDS ?? "").split(/[\s,]+/).some(Boolean)
  )
    warnings.push("VIDEO_PIPELINE_V2=allowlist with no VIDEO_PIPELINE_V2_USER_IDS keeps everyone on v1.");
  // AI Film / AI Clip rollout (lib/video-workflow/ai-modes.ts): any other value means off.
  if (env.VIDEO_AI_MODES !== undefined && !["off", "allowlist", "on"].includes(env.VIDEO_AI_MODES.trim().toLowerCase()))
    errors.push("VIDEO_AI_MODES must be off, allowlist or on.");
  if (
    env.VIDEO_AI_MODES?.trim().toLowerCase() === "allowlist" &&
    !(env.VIDEO_AI_MODES_USER_IDS ?? "").split(/[\s,]+/).some(Boolean)
  )
    warnings.push("VIDEO_AI_MODES=allowlist with no VIDEO_AI_MODES_USER_IDS hides AI Film and AI Clip from everyone.");
  if (
    env.VIDEO_PRO_PROMPT_UPSAMPLER !== undefined &&
    !["off", "turbo", "max"].includes(env.VIDEO_PRO_PROMPT_UPSAMPLER)
  )
    errors.push("VIDEO_PRO_PROMPT_UPSAMPLER must be off, turbo or max.");
  if (
    env.VIDEO_TRANSITION_SFX_ENABLED === "true" &&
    !(env.TRANSITION_SFX_BASE_URL || env.R2_PUBLIC_BASE_URL)
  )
    errors.push("Transition SFX need TRANSITION_SFX_BASE_URL or R2_PUBLIC_BASE_URL.");
  if (env.VIDEO_TRANSITION_SFX_ENABLED === "true")
    warnings.push("Transition SFX: confirm every sfx/*.mp3 from scripts/generate-transition-sfx.mjs is uploaded; a missing file fails the render.");
  if (env.VIDEO_FLUX2_REFERENCE_PARAM?.trim() && !/^[a-z_]+$/.test(env.VIDEO_FLUX2_REFERENCE_PARAM.trim()))
    errors.push("VIDEO_FLUX2_REFERENCE_PARAM must be unset (input_images), off, or the FLUX 2 reference input name.");
  for (const workload of ["VIDEO_SCRIPT", "SHOT_PLANNER"])
    if (env[`OPENAI_${workload}_REASONING`] !== undefined &&
        !["none", "low", "medium", "high"].includes(env[`OPENAI_${workload}_REASONING`]!))
      errors.push(`OPENAI_${workload}_REASONING must be none, low, medium or high.`);
  if (env.VIDEO_STORY_SPEAKING_MODEL?.trim() && !["avatar", "reference"].includes(env.VIDEO_STORY_SPEAKING_MODEL.trim()))
    errors.push("VIDEO_STORY_SPEAKING_MODEL must be unset (avatar), avatar or reference.");
  if (env.VIDEO_FLUX2_RESOLUTION !== undefined && !env.VIDEO_FLUX2_RESOLUTION.trim())
    errors.push("VIDEO_FLUX2_RESOLUTION must be the exact schema value (for example \"2 MP\") or unset.");
  const limit = Number(env.VIDEO_QA_MAX_MEDIA_ASSETS ?? 12);
  if (!Number.isInteger(limit) || limit < 1 || limit > 40)
    errors.push("VIDEO_QA_MAX_MEDIA_ASSETS must be 1..40.");
  if (
    env.VIDEO_AUDIO_MASTERING_ENABLED === "true" ||
    env.VIDEO_QA_MEDIA_INSPECTION_ENABLED === "true"
  ) {
    try {
      const url = new URL(env.AUDIO_MASTERING_URL ?? "");
      if (
        url.protocol !== "https:" ||
        url.pathname !== "/" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new Error();
    } catch {
      errors.push("AUDIO_MASTERING_URL must be a root HTTPS origin.");
    }
    if ((env.AUDIO_MASTERING_TOKEN?.trim().length ?? 0) < 32)
      errors.push("AUDIO_MASTERING_TOKEN must contain at least 32 characters.");
    warnings.push(
      "Verify deployed media-service readiness, source allowlist, capacity and R2 access separately.",
    );
  }
  const models: Record<string, string[]> = {
    ELEVENLABS_NARRATION_MODEL: [
      "eleven_v3",
      "eleven_v4",
      "eleven_multilingual_v2",
    ],
    ELEVENLABS_TIMED_MODEL: ["eleven_turbo_v2_5", "eleven_flash_v2_5"],
    ELEVENLABS_PREVIEW_MODEL: ["eleven_turbo_v2_5", "eleven_flash_v2_5"],
    ELEVENLABS_MUSIC_MODEL: ["music_v1", "music_v2_5"],
  };
  for (const [name, values] of Object.entries(models))
    if (env[name] && !values.includes(env[name]!))
      errors.push(`${name} is unsupported.`);
  if (env.VIDEO_SCRIPT_ROLLOUT_ENABLED === "true") {
    const canary = Number(env.VIDEO_SCRIPT_CANARY_PERCENT ?? 0),
      shadow = Number(env.VIDEO_SCRIPT_SHADOW_PERCENT ?? 0);
    if (
      ![canary, shadow].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 100,
      ) ||
      canary + shadow > 100
    )
      errors.push(
        "Script canary/shadow percentages must be 0..100 and sum to <=100.",
      );
    if (!env.OPENAI_SCRIPT_CONTROL_MODEL?.trim())
      errors.push("Controlled rollout needs OPENAI_SCRIPT_CONTROL_MODEL.");
    if (
      env.OPENAI_SCRIPT_CONTROL_MODEL ===
      (env.OPENAI_VIDEO_SCRIPT_MODEL || env.OPENAI_SCRIPT_MODEL || "gpt-6-luna")
    )
      errors.push("Control and candidate script models must differ.");
  }
  const enforcedStages = ["SCRIPT", "PRE_RENDER", "FINAL"].filter(
    (stage) => env[`VIDEO_QA_${stage}_MODE`] === "enforce",
  );
  if (env.VIDEO_QA_REQUIRE_COMPLETE === "true" && enforcedStages.length)
    // Facts, spoken duration, acoustic pronunciation and perceptual review are
    // always "unverified", so strict coverage rejects 100% of enforced jobs.
    errors.push(
      `VIDEO_QA_REQUIRE_COMPLETE=true with enforced QA (${enforcedStages.join(", ")}) rejects every generation; use shadow mode or disable strict coverage.`,
    );
  else if (env.VIDEO_QA_REQUIRE_COMPLETE === "true")
    warnings.push(
      "Strict coverage blocks unverified facts, pronunciation and perceptual evidence. It is not an automatic production approval.",
    );
  if (env.VIDEO_SHOT_EDITING_ENABLED === "true" && env.VIDEO_SCRIPT_ROLLOUT_ENABLED === "true")
    errors.push("Shot editing cannot run with the script rollout enabled; resumed rollout jobs would fail.");
  return { valid: errors.length === 0, errors, warnings };
}

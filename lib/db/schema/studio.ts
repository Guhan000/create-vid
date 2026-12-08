import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text, unique, uniqueIndex } from "drizzle-orm/sqlite-core";
import { createdAt, updatedAt, uuidPk } from "./_shared";
import { user } from "./auth";

/**
 * CreatVid Studio. Every user-owned table carries `user_id` (even when a parent
 * row already implies it) so `lib/db` can scope every query by owner without
 * joins. Only `studio_presets` is global.
 */
const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });
const json = <T>(name: string, fallback: "{}" | "[]") =>
  text(name, { mode: "json" }).$type<T>().notNull().default(sql.raw(`'${fallback}'`));
type Json = Record<string, unknown>;

export const studioPresets = sqliteTable(
  "studio_presets",
  {
    id: uuidPk(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    inputs: json<Json[]>("inputs", "[]"),
    template: json<Json>("template", "{}"),
    tiers: json<Json>("tiers", "{}"),
    seriesHook: json<Json>("series_hook", "{}"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
);

export const customVoices = sqliteTable(
  "custom_voices",
  {
    id: uuidPk(),
    userId: userRef(),
    name: text("name").notNull(),
    source: text("source").notNull(),
    provider: text("provider").notNull().default("elevenlabs"),
    providerVoiceId: text("provider_voice_id").notNull(),
    previewKey: text("preview_key"),
    settings: json<Json>("settings", "{}"),
    status: text("status").notNull().default("ready"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("custom_voices_source_check", sql`${t.source} in ('library', 'designed', 'cloned')`),
    check("custom_voices_status_check", sql`${t.status} in ('pending', 'ready', 'failed', 'deleted')`),
    index("custom_voices_user_idx").on(t.userId),
  ],
);

export const studioProjects = sqliteTable(
  "studio_projects",
  {
    id: uuidPk(),
    userId: userRef(),
    format: text("format").notNull(),
    title: text("title").notNull().default(""),
    aspect: text("aspect").notNull().default("9:16"),
    status: text("status").notNull().default("draft"),
    styleLock: json<Json>("style_lock", "{}"),
    sourcePreset: text("source_preset"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    /** R4 (0006): the public series page (/s/<share_slug>). */
    shareSlug: text("share_slug"),
    shared: integer("shared", { mode: "boolean" }).notNull().default(false),
    /**
     * R7 (0007): a long video's outline (title, logline, chapters with their
     * summary, length, places, cast and ending). '{}' for every other project.
     */
    outline: json<Json>("outline", "{}"),
  },
  (t) => [
    check("studio_projects_format_check", sql`${t.format} in ('clip', 'series', 'film', 'longform')`),
    check("studio_projects_aspect_check", sql`${t.aspect} in ('9:16', '16:9', '1:1')`),
    check("studio_projects_status_check", sql`${t.status} in ('draft', 'active', 'archived')`),
    index("studio_projects_user_idx").on(t.userId, t.updatedAt),
    uniqueIndex("studio_projects_share_slug_unique").on(t.shareSlug),
  ],
);

export const studioSeriesBible = sqliteTable(
  "studio_series_bible",
  {
    id: uuidPk(),
    userId: userRef(),
    projectId: text("project_id").notNull().unique().references(() => studioProjects.id, { onDelete: "cascade" }),
    characters: json<Json[]>("characters", "[]"),
    world: json<Json>("world", "{}"),
    plotSoFar: text("plot_so_far").notNull().default(""),
    openThreads: json<Json[]>("open_threads", "[]"),
    version: integer("version").notNull().default(1),
    updatedAt: updatedAt(),
  },
);

export const studioCast = sqliteTable(
  "studio_cast",
  {
    id: uuidPk(),
    userId: userRef(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("character"),
    referenceKeys: json<string[]>("reference_keys", "[]"),
    voiceId: text("voice_id"),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    /**
     * R3 saved characters (0005). No CHECKs on purpose (adding one rebuilds
     * the table); lib/studio/characters validates. `saved` = shown in the
     * library (D13: a character from a finished video stays hidden until the
     * user saves it); `consent` = the D12 box was ticked for uploaded photos;
     * `status` = the character job (ready, making, failed).
     */
    look: text("look").notNull().default(""),
    headshotKey: text("headshot_key"),
    fullBodyKey: text("full_body_key"),
    voiceSampleKey: text("voice_sample_key"),
    source: text("source").notNull().default("generated"),
    saved: integer("saved", { mode: "boolean" }).notNull().default(false),
    consent: integer("consent", { mode: "boolean" }).notNull().default(false),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    originEpisodeId: text("origin_episode_id"),
    status: text("status").notNull().default("ready"),
    error: text("error"),
  },
  (t) => [
    check("studio_cast_kind_check", sql`${t.kind} in ('character', 'location', 'product')`),
    index("studio_cast_user_idx").on(t.userId),
    index("studio_cast_library_idx").on(t.userId, t.saved, t.archived),
  ],
);

export const studioEpisodes = sqliteTable(
  "studio_episodes",
  {
    id: uuidPk(),
    userId: userRef(),
    projectId: text("project_id").notNull().references(() => studioProjects.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    title: text("title").notNull().default(""),
    inputMode: text("input_mode").notNull().default("idea"),
    input: text("input").notNull().default(""),
    script: json<Json>("script", "{}"),
    targetSeconds: integer("target_seconds").notNull(),
    status: text("status").notNull().default("draft"),
    /**
     * R1a engine fields. No CHECKs here on purpose: adding one rebuilds the
     * table, which would cascade to shots and scheduled posts. lib/engine
     * validates the values (like plan ids).
     */
    plan: json<Json>("plan", "{}"),
    tier: text("tier").notNull().default("better"),
    look: text("look").notNull().default("auto"),
    aspect: text("aspect").notNull().default("9:16"),
    language: text("language").notNull().default("en"),
    captionStyle: text("caption_style").notNull().default("auto"),
    estimateCredits: integer("estimate_credits").notNull().default(0),
    /** R3 (0005): what happened, written by the planner after the episode is ready (series memory). */
    summary: text("summary").notNull().default(""),
    /**
     * R4 (0006): the public watch page (/v/<share_slug>). `shared` = the
     * owner turned Share on; `share_idea` = the prompt is copied by "Make one
     * like this" (off by default). The slug stays when sharing is turned off.
     */
    shareSlug: text("share_slug"),
    shared: integer("shared", { mode: "boolean" }).notNull().default(false),
    shareIdea: integer("share_idea", { mode: "boolean" }).notNull().default(false),
    /**
     * R7 (0007): 'episode' (default), 'chapter' (a part of a long video,
     * hidden as a video of its own) or 'cut' (number 0: the chapters joined,
     * shown as the project's video). No CHECK (it would rebuild the table);
     * lib/studio/long validates.
     */
    kind: text("kind").notNull().default("episode"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("studio_episodes_number_unique").on(t.projectId, t.number),
    check("studio_episodes_mode_check", sql`${t.inputMode} in ('idea', 'script')`),
    check("studio_episodes_seconds_check", sql`${t.targetSeconds} between 5 and 3600`),
    check("studio_episodes_status_check", sql`${t.status} in ('draft', 'planned', 'rendering', 'ready', 'failed', 'published')`),
    index("studio_episodes_user_idx").on(t.userId),
    uniqueIndex("studio_episodes_share_slug_unique").on(t.shareSlug),
  ],
);

export const studioShots = sqliteTable(
  "studio_shots",
  {
    id: uuidPk(),
    userId: userRef(),
    episodeId: text("episode_id").notNull().references(() => studioEpisodes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** The plan beat this shot renders (EpisodePlan.beats[].id). */
    beatId: text("beat_id").notNull().default(""),
    sceneIndex: integer("scene_index").notNull().default(0),
    source: text("source").notNull().default("ai_video"),
    /** Video mode for ai_video: text, frame or refs. */
    mode: text("mode"),
    prompt: text("prompt").notNull().default(""),
    dialogue: json<Json[]>("dialogue", "[]"),
    castIds: json<string[]>("cast_ids", "[]"),
    /** Frame and reference R2 keys: { firstFrame?, lastFrame?, images[], videos[], audios[] }. */
    refs: json<Json>("refs", "{}"),
    overlays: json<Json[]>("overlays", "[]"),
    tier: text("tier").notNull().default("better"),
    model: text("model"),
    durationS: real("duration_s").notNull(),
    status: text("status").notNull().default("planned"),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("studio_shots_position_unique").on(t.episodeId, t.position),
    check("studio_shots_source_check", sql`${t.source} in ('ai_video', 'stock', 'template', 'still')`),
    check("studio_shots_tier_check", sql`${t.tier} in ('good', 'better', 'best')`),
    check("studio_shots_status_check", sql`${t.status} in ('planned', 'rendering', 'ready', 'failed', 'refused')`),
    check("studio_shots_duration_check", sql`${t.durationS} > 0`),
    index("studio_shots_user_idx").on(t.userId),
  ],
);

export const studioShotVersions = sqliteTable(
  "studio_shot_versions",
  {
    id: uuidPk(),
    userId: userRef(),
    shotId: text("shot_id").notNull().references(() => studioShots.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    r2Key: text("r2_key"),
    costUsd: real("cost_usd").notNull().default(0),
    credits: integer("credits").notNull().default(0),
    selected: integer("selected", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("studio_shot_versions_shot_idx").on(t.shotId), index("studio_shot_versions_user_idx").on(t.userId)],
);

export const studioTimeline = sqliteTable(
  "studio_timeline",
  {
    id: uuidPk(),
    userId: userRef(),
    episodeId: text("episode_id").notNull().unique().references(() => studioEpisodes.id, { onDelete: "cascade" }),
    edl: json<Json>("edl", "{}"),
    version: integer("version").notNull().default(1),
    updatedAt: updatedAt(),
    /** R4 (0006): the editor changed this timeline; Export and later runs keep it (E-D2, E-D3). */
    edited: integer("edited", { mode: "boolean" }).notNull().default(false),
  },
);

export const studioReleasePlan = sqliteTable(
  "studio_release_plan",
  {
    id: uuidPk(),
    userId: userRef(),
    projectId: text("project_id").notNull().unique().references(() => studioProjects.id, { onDelete: "cascade" }),
    cadence: text("cadence").notNull().default("daily"),
    timeLocal: text("time_local").notNull().default("19:00"),
    timezone: text("timezone").notNull().default("America/New_York"),
    platforms: json<string[]>("platforms", "[]"),
    nextAt: text("next_at"),
    updatedAt: updatedAt(),
  },
  (t) => [check("studio_release_plan_cadence_check", sql`${t.cadence} in ('daily', 'weekdays', 'weekly', 'manual')`)],
);

/** One render = one paid unit of work (a shot, an episode cut, a long-form chapter). */
export const renders = sqliteTable(
  "renders",
  {
    id: uuidPk(),
    userId: userRef(),
    episodeId: text("episode_id").references(() => studioEpisodes.id, { onDelete: "set null" }),
    /** The shot a beat render belongs to. */
    shotId: text("shot_id").references(() => studioShots.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("queued"),
    r2Key: text("r2_key"),
    durationS: real("duration_s"),
    creditsReserved: integer("credits_reserved").notNull().default(0),
    creditsCharged: integer("credits_charged").notNull().default(0),
    chargeRef: text("charge_ref").unique(),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    finishedAt: text("finished_at"),
  },
  (t) => [
    check("renders_kind_check", sql`${t.kind} in ('shot', 'beat', 'image', 'audio', 'episode', 'preview', 'longform')`),
    check("renders_status_check", sql`${t.status} in ('queued', 'running', 'succeeded', 'failed', 'cancelled')`),
    check("renders_credits_check", sql`${t.creditsReserved} >= 0 and ${t.creditsCharged} >= 0`),
    index("renders_user_idx").on(t.userId, t.createdAt),
  ],
);

/** One provider call (Replicate, ElevenLabs, Remotion…). Cost is tracked per call. */
export const renderJobs = sqliteTable(
  "render_jobs",
  {
    id: uuidPk(),
    userId: userRef(),
    renderId: text("render_id").notNull().references(() => renders.id, { onDelete: "cascade" }),
    shotVersionId: text("shot_version_id").references(() => studioShotVersions.id, { onDelete: "set null" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    externalId: text("external_id"),
    status: text("status").notNull().default("queued"),
    attempt: integer("attempt").notNull().default(1),
    /** Sent with the submit where the provider supports it (Loopling). */
    idempotencyKey: text("idempotency_key"),
    /** This attempt holds a slot in the provider gate. */
    gateHeld: integer("gate_held", { mode: "boolean" }).notNull().default(false),
    /** What the job should cost (counted against the daily cap while it runs). */
    estimateUsd: real("estimate_usd").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    request: json<Json>("request", "{}"),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    finishedAt: text("finished_at"),
  },
  (t) => [
    unique("render_jobs_external_unique").on(t.provider, t.externalId),
    unique("render_jobs_attempt_unique").on(t.renderId, t.attempt),
    check(
      "render_jobs_status_check",
      sql`${t.status} in ('queued', 'submitting', 'running', 'succeeded', 'failed', 'refused', 'ambiguous', 'cancelled', 'skipped')`,
    ),
    index("render_jobs_render_idx").on(t.renderId),
    index("render_jobs_created_idx").on(t.createdAt),
  ],
);

/** API keys for the MCP server and API (only a hash is stored). */
export const apiKeys = sqliteTable(
  "api_keys",
  {
    id: uuidPk(),
    userId: userRef(),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    lastUsedAt: text("last_used_at"),
    revokedAt: text("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [index("api_keys_user_idx").on(t.userId)],
);

/** MCP clients a user connected (Claude, ChatGPT, Codex, Cursor…), shown in Settings. */
export const mcpClients = sqliteTable(
  "mcp_clients",
  {
    id: uuidPk(),
    userId: userRef(),
    clientId: text("client_id").notNull(),
    clientName: text("client_name").notNull(),
    scopes: json<string[]>("scopes", "[]"),
    lastUsedAt: text("last_used_at"),
    revokedAt: text("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [unique("mcp_clients_user_client_unique").on(t.userId, t.clientId)],
);

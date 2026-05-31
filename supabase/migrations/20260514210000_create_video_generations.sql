-- Video generations: one row per "Generate video" request, with all pipeline
-- assets attached. Scenes (script beat + generated image) live in a single
-- JSONB column because they are always queried with the parent row. The
-- captions transcript (ElevenLabs scribe_v2 output) lives in `transcript`
-- JSONB. Voice + R2 keys are first-class columns so they are easy to filter.

create table if not exists public.video_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  -- pipeline state machine: 'running' until terminal, then 'completed' or 'failed'.
  status text not null default 'running'
    check (status in ('running', 'completed', 'failed')),
  -- nullable for terminal states; populated while status='running' so the UI
  -- can render "Generating voiceover...", "Generating images...", etc.
  current_step text null
    check (current_step is null or current_step in (
      'scripting', 'voicing', 'transcribing', 'imaging'
    )),
  -- populated when status='failed'.
  error_message text null,

  -- input (from the form / server action)
  prompt text not null,
  script_mode boolean not null default false,
  duration_seconds integer not null
    check (duration_seconds in (30, 60, 90)),
  aspect text not null
    check (aspect in ('9:16', '16:9', '1:1')),
  video_type text not null
    check (video_type in ('moving', 'full_ai', 'stock')),
  video_style text null,

  -- script step output (OpenAI gpt-4o-mini → VideoScriptPack)
  title text null,
  full_voiceover_script text null,
  -- jsonb: VideoGenerationScene[]
  --   { index, voiceover, imagePrompt, image: { url, objectKey, predictionId, contentType } | null }
  scenes jsonb null,

  -- voice step output (ElevenLabs TTS → R2)
  voice_id text null,
  voice_tts_model text null,
  voice_audio_url text null,
  voice_audio_object_key text null,
  voice_character_count integer null,

  -- transcript step output (ElevenLabs scribe_v2 — this IS our captions data)
  -- jsonb: VideoGenerationTranscript
  --   { text, languageCode, modelId, audioDurationSecs, words: [{ text, start, end, type }] }
  transcript jsonb null,

  -- music selection (form still sends it; the Inngest music step is disabled).
  music_track_id text null,

  -- timing
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz null
);

create index if not exists video_generations_user_created_idx
  on public.video_generations (user_id, created_at desc);

create index if not exists video_generations_status_idx
  on public.video_generations (status);

-- Generic updated_at trigger (defined once, reusable for future tables).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists video_generations_set_updated_at on public.video_generations;
create trigger video_generations_set_updated_at
  before update on public.video_generations
  for each row execute procedure public.set_updated_at();

-- Row Level Security: each user only sees their own generations.
-- Inngest writes use the service-role key, which bypasses RLS.
alter table public.video_generations enable row level security;

create policy "Users can read own generations"
  on public.video_generations for select
  using (auth.uid() = user_id);

create policy "Users can insert own generations"
  on public.video_generations for insert
  with check (auth.uid() = user_id);

create policy "Users can update own generations"
  on public.video_generations for update
  using (auth.uid() = user_id);

create policy "Users can delete own generations"
  on public.video_generations for delete
  using (auth.uid() = user_id);

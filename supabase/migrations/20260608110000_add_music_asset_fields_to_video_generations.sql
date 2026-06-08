-- Background music is generated/persisted per generation so Remotion Lambda can
-- read a real public audio URL during render.

alter table public.video_generations
  add column if not exists music_audio_url text null,
  add column if not exists music_audio_object_key text null,
  add column if not exists music_audio_content_type text null,
  add column if not exists music_duration_secs numeric null;

do $$
declare
  conname text;
begin
  select c.conname
    into conname
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  where t.relname = 'video_generations'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%current_step%';

  if conname is not null then
    execute format('alter table public.video_generations drop constraint %I', conname);
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_current_step_check
  check (
    current_step is null
    or current_step in (
      'scripting', 'voicing', 'transcribing', 'music', 'imaging', 'rendering'
    )
  );

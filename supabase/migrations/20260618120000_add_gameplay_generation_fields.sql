-- Gameplay generations reuse the shared script, voice, music, captions, and
-- Remotion render pipeline, but their visual source is a pre-uploaded R2 clip.

alter table public.video_generations
  add column if not exists gameplay_game_id text null,
  add column if not exists gameplay_clip_id text null;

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
    and pg_get_constraintdef(c.oid) ilike '%gameplay_game_id%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_gameplay_game_id_check
  check (
    gameplay_game_id is null
    or gameplay_game_id in (
      'subway-surfer',
      'temple-run',
      'minecraft',
      'gta-5',
      'steep-surfing'
    )
  );

create index if not exists video_generations_user_gameplay_created_idx
  on public.video_generations (user_id, gameplay_game_id, created_at desc)
  where generator_family = 'gameplay';

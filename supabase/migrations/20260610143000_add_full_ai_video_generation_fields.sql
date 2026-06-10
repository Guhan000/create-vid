-- Full AI faceless generations add image-to-video clips per scene.
-- The quality column is nullable because Moving Image and Stock do not use it.
-- Individual clip metadata is stored inside the existing scenes jsonb payload
-- next to each scene image to keep history/render reads parent-row scoped.

alter table public.video_generations
  add column if not exists full_ai_quality text null;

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
    and pg_get_constraintdef(c.oid) ilike '%full_ai_quality%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_full_ai_quality_check
  check (
    full_ai_quality is null
    or full_ai_quality in ('high', 'ultra_high')
  );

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
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_current_step_check
  check (
    current_step is null
    or current_step in (
      'scripting',
      'voicing',
      'transcribing',
      'music',
      'imaging',
      'videoing',
      'rendering'
    )
  );

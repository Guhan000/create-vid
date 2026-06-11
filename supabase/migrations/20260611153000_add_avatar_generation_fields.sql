-- Avatar generations are their own generator family. `video_type` remains the
-- faceless sub-mode field, so non-faceless rows can leave it null.

alter table public.video_generations
  alter column video_type drop not null;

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
    and pg_get_constraintdef(c.oid) ilike '%video_type%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_video_type_check
  check (
    video_type is null
    or video_type in ('moving', 'full_ai', 'stock')
  );

alter table public.video_generations
  add column if not exists avatar_preset_id text null,
  add column if not exists avatar_quality text null;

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
    and pg_get_constraintdef(c.oid) ilike '%avatar_quality%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_avatar_quality_check
  check (
    avatar_quality is null
    or avatar_quality in ('high', 'ultra_high')
  );

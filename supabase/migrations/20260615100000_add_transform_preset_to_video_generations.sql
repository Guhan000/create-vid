-- Moving AI videos can choose a Remotion transform preset for still-image motion.
-- Nullable keeps existing and non-moving generations backward-safe.

alter table public.video_generations
  add column if not exists transform_preset text null;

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
    and pg_get_constraintdef(c.oid) ilike '%transform_preset%';

  if conname is not null then
    execute format(
      'alter table public.video_generations drop constraint %I',
      conname
    );
  end if;
end $$;

alter table public.video_generations
  add constraint video_generations_transform_preset_check
  check (
    transform_preset is null
    or transform_preset in (
      'cinematic_drift',
      'slow_push',
      'parallax_float',
      'orbit_tilt',
      'punch_zoom',
      'handheld_sway'
    )
  );
